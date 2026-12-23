# SPDX-License-Identifier: GPL-3.0-or-later
# Runtime loader for the Third Beis HaMikdash `engine-pack` (GLB + JSON metadata) in Godot 4.
#
# Coordinate system match:
#   Both Three.js / glTF 2.0 and Godot 4 use a right-handed Y-up coordinate system:
#     +X = East, -X = West, +Y = Up, +Z = South, -Z = North.
#   Exported GLB geometry is in meters; dimensions.json and eras.json camera poses are in
#   standard amos (1 amah = 0.48 m).
#
# Compression:
#   Default engine-pack GLBs use EXT_meshopt_compression + KHR_mesh_quantization.
#   Godot 4.3's built-in GLTFDocument does not include decoders for those required extensions;
#   use the `-godot.zip` release archive or export with `npm run export:engine -- --no-meshopt`
#   (dedup/prune + core glTF 2.0 JPEG/PNG textures, zero required extensions) for direct loading.
#
# Modular packs (data/assemblies.json is present):
#   An era GLB holds only the Temple. models/shared/ holds the terrain, which stays loaded between
#   eras, and models/shittos/ holds one GLB per alternative reading. apply_shittah() and
#   apply_amah_standard() change the scene without loading the era again. In older packs each era
#   GLB holds everything, and those load as before.

class_name TemplePackLoader
extends Node3D

const DEFAULT_AMAH: float = 0.48
const DEFAULT_CAMERA_FOV: float = 50.0

# Release that this template matches. A pack from an older release, such as v1.1.0, still loads.
const DEFAULT_RELEASE_TAG: String = "v1.4.0"
const DEFAULT_RELEASE_REPOSITORY: String = "Moriah-Studios/third-beis-hamikdash-3d"
const GODOT_PACK_VARIANT: String = "godot"

# Exact glTF scatter names only. Far trees and other LODs keep their original meshes.
const LANDSCAPE_ASSET_MAP := {
	"olives-near": "judean_olive_sculpt",
	"olives-near-gnarled": "judean_olive_gnarled_sculpt",
	"cypress-near": "judean_cypress_sculpt",
	"outcrops": "judean_outcrop_crag_sculpt",
	"moriah-bedrock": "judean_bedrock_ledge_sculpt",
	"karst-scarps": "judean_karst_scarp_sculpt",
	"talus-scree": "judean_talus_boulder_sculpt",
	"maquis-scrub": "judean_maquis_scrub_sculpt",
	"terrace-grass": "judean_tussock_grass_sculpt",
}
# Closed solid rock sculpts. Their surfaces always cull back faces, whatever the GLB's material says;
# flora keeps its own culling for leaf cards.
const SOLID_ROCK_ASSETS: Array[String] = [
	"judean_outcrop_crag_sculpt",
	"judean_bedrock_ledge_sculpt",
	"judean_karst_scarp_sculpt",
	"judean_talus_boulder_sculpt",
]

# Triangles of a prism, clockwise from outside, which is the front in Godot. The corners are 0-3
# around the bottom and 4-7 above them.
const PRISM_FACES: Array[int] = [
	0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
]

# Repeated pieces such as paving and columns are stored once, with a list of places. Godot 4.3 refuses
# to open a GLB that requires this extension unless a class says that it is handled.
const INSTANCING: String = "EXT_mesh_gpu_instancing"

class InstancingSupport extends GLTFDocumentExtension:
	func _get_supported_extensions() -> PackedStringArray:
		return PackedStringArray([INSTANCING])

signal zone_changed(result: Dictionary)
signal stage_changed(sequence_id: String, index: int, stage: Dictionary)
signal pack_loaded(manifest: Dictionary)
signal era_loaded(era_id: String, era_root: Node3D)
## The requested time of day changed. The hour is in [0, 24).
signal solar_hour_changed(hour: float)

## Path to the exported engine-pack folder (contains manifest.json, data/, and models/).
@export var pack_dir: String = "res://engine-pack"

## Era loaded automatically on _ready() when auto_load_on_ready is enabled.
@export var initial_era: String = "bayis_shlishi"

## Active display language for bilingual Torah metadata ("en" or "he").
@export_enum("en", "he") var language: String = "en"

## Automatically load JSON metadata and initial_era when entering the scene tree.
@export var auto_load_on_ready: bool = true

## Automatically generate StaticBody3D colliders, from data/colliders.json for each era of a modular
## pack and otherwise from dimensions.json.
@export var auto_build_colliders: bool = true

## Automatically frame the viewport's active Camera3D after loading an era.
@export var auto_frame_camera: bool = true

## Use the pack's optional sculpted GLBs for matching landscape batches.
@export var use_sculpted_landscape: bool = true

## Create a TempleSolarClock that drives the DirectionalLight3D and WorldEnvironment of the scene.
@export var auto_solar_clock: bool = true

## Add the time-of-day panel (slider, HH:MM label, five window presets) to the scene.
@export var show_solar_hud: bool = true

## Release tag of the engine-pack that this loader is meant for.
@export var release_tag: String = DEFAULT_RELEASE_TAG

var manifest: Dictionary = {}
var dimensions: Dictionary = {}
var eras_by_id: Dictionary = {}
var sources_by_id: Dictionary = {}
var kedushah: Dictionary = {}
var sequences: Dictionary = {}
var _zone_defaults: Dictionary = {}
var _last_zone: Dictionary = {}

## Requested Jerusalem solar hour in [0, 24). 6.5 is the Morning Tamid.
var solar_hour: float = TempleSolarClock.DEFAULT_SOLAR_HOUR
var solar_clock: TempleSolarClock = null
var solar_hud: TempleSolarHud = null

var current_era_id: String = ""
var current_era_root: Node3D = null
var collider_body: StaticBody3D = null

## data/assemblies.json, or empty for a pack that is not modular.
var assemblies: Dictionary = {}
## The Shittah answers in force: question -> answer.
var current_shittah: Dictionary = {}
## The last id given to apply_amah_standard(). Empty while the pack's own amah is in use.
var current_amah_standard: String = ""
## Size of the Temple relative to the pack. 1.0 is an amah of 0.48 m.
var temple_scale: float = 1.0

# Only modular packs have these roots. Just the Temple takes the scale of the amah.
var temple_root: Node3D = null
var terrain_root: Node3D = null
var _survey_root: Node3D = null # surveyed structures that came inside an era GLB

var _landscape_meshes: Dictionary = {} # validated GLB path -> Mesh, never a scene node
var _terrain_by_path: Dictionary = {}  # path -> Node3D
var _variants_by_path: Dictionary = {} # path -> Node3D
var _era_nodes: Dictionary = {}        # glTF node name -> Array of Node3D
var _hidden_nodes: Array[Node3D] = []
var _moved_nodes: Dictionary = {}      # Node3D -> its own Transform3D

var _colliders_by_era: Dictionary = {}
var _colliders_wanted: bool = false    # true once build_wall_colliders() is called
var _collider_host: Node3D = null
var _removable_colliders: Dictionary = {} # index in "base" -> CollisionShape3D
var _shittah_colliders: Array[CollisionShape3D] = []


func _ready() -> void:
	if auto_solar_clock:
		_setup_solar_clock()
	if not auto_load_on_ready:
		return
	if not load_pack_data():
		return
	if auto_build_colliders:
		build_wall_colliders()
	if not initial_era.is_empty():
		load_era(initial_era)


## Sets the time of day in hours on the Jerusalem solar clock (0.0 = midnight, 12.0 = noon). The value
## wraps into [0, 24), and the light, sky, ambient light and fog ease to it. Set immediate to true to
## skip the easing.
func set_solar_hour(hour: float, immediate: bool = false) -> void:
	if solar_clock == null:
		_setup_solar_clock()
	solar_hour = TempleSolarClock.wrap_hour(hour) if is_finite(hour) else TempleSolarClock.DEFAULT_SOLAR_HOUR
	if solar_clock != null:
		solar_clock.set_solar_hour(solar_hour, immediate)


## Moves the clock to the canonical hour of a halachic window (TempleSolarClock.SolarWindow value).
func set_lighting_preset(window: int) -> void:
	set_solar_hour(TempleSolarClock.preset_hour(window))


## "HH:MM · window name" for the requested hour, in "en" or "he" (the active language when empty).
func describe_solar_hour(lang: String = "") -> String:
	return TempleSolarClock.describe_hour(solar_hour, lang if not lang.is_empty() else language)


## Switches the active language ("en" or "he") of the loader and of its time-of-day panel.
func set_language(lang: String) -> void:
	language = "he" if lang == "he" else "en"
	if solar_hud != null:
		solar_hud.set_language(language)


## Name of the release ZIP of a pack variant, such as
## "third-beis-hamikdash-engine-pack-v1.4.0-godot.zip". Godot reads the "godot" variant directly.
static func release_zip_name(tag: String = DEFAULT_RELEASE_TAG, variant: String = GODOT_PACK_VARIANT) -> String:
	return "third-beis-hamikdash-engine-pack-%s-%s.zip" % [tag, variant]


## Download URL of the release ZIP of a pack variant. The matching ".sha256" file sits beside it.
static func release_zip_url(tag: String = DEFAULT_RELEASE_TAG, variant: String = GODOT_PACK_VARIANT) -> String:
	var safe := RegEx.new()
	safe.compile("\\A[A-Za-z0-9._-]+\\z")
	for segment in [tag, variant]:
		if segment == "." or segment == ".." or safe.search(segment) == null:
			push_error("TemplePackLoader: invalid release tag or variant.")
			return ""
	return "https://github.com/%s/releases/download/%s/%s" % [DEFAULT_RELEASE_REPOSITORY, tag, release_zip_name(tag, variant)]


## Loads manifest.json, data/eras.json, data/sources.json, and data/dimensions.json.
func load_pack_data() -> bool:
	_landscape_meshes.clear()
	manifest = _read_json_dict(safe_pack_path(pack_dir, "manifest.json", "manifest"))
	if manifest.is_empty():
		push_warning("TemplePackLoader: manifest.json missing or empty in '%s'; falling back to default paths." % pack_dir)

	var eras_raw: Variant = _read_json(_resolve_data_path("eras", "data/eras.json"))
	eras_by_id = _index_records_by_id(eras_raw, ["TEMPLE_ERAS", "eras", "items"])

	var sources_raw: Variant = _read_json(_resolve_data_path("sources", "data/sources.json"))
	sources_by_id = _index_records_by_id(sources_raw, ["sources", "entries", "items"])

	for source in sources_by_id.values():
		if not source.get("era"):
			source["era"] = "bayis_shlishi"

	var zones: Variant = _read_listed_json("kedushah", "data/kedushah.json")
	var guides: Variant = _read_listed_json("sequences", "data/sequences.json")
	kedushah = zones if zones is Dictionary else {}
	sequences = guides if guides is Dictionary else {}
	_zone_defaults.clear()
	_last_zone = {}
	for choice in kedushah.get("defaults", []):
		_zone_defaults[choice.key] = choice.value

	dimensions = _read_json_dict(_resolve_data_path("dimensions", "data/dimensions.json"))

	if not _load_modular_data():
		return false

	pack_loaded.emit(manifest)
	return not eras_by_id.is_empty() or not sources_by_id.is_empty() or not dimensions.is_empty()


## Returns the conversion factor in meters per amah (default 0.48 m).
func get_amah_meters() -> float:
	if dimensions.has("AMAH"):
		return float(dimensions["AMAH"])
	if dimensions.has("amahMeters"):
		return float(dimensions["amahMeters"])
	var coord_sys: Variant = manifest.get("coordinateSystem", {})
	if coord_sys is Dictionary and coord_sys.has("amahMeters"):
		return float(coord_sys["amahMeters"])
	if manifest.has("amahMeters"):
		return float(manifest["amahMeters"])
	return DEFAULT_AMAH


## Dynamically loads models/eras/<era_id>.glb at runtime using Godot's GLTFDocument + GLTFState.
func load_era(era_id: String) -> Node3D:
	if era_id.is_empty():
		push_error("TemplePackLoader: era_id must not be empty.")
		return null

	var glb_path: String = _resolve_era_glb_path(era_id)
	if glb_path.is_empty() or not FileAccess.file_exists(glb_path):
		push_error("TemplePackLoader: Era GLB not found at '%s'." % glb_path)
		return null

	var nodes_by_name: Dictionary = {}
	var era_root: Node3D = _load_glb(glb_path, nodes_by_name)
	if era_root == null:
		return null

	# Load everything that the era needs before the old one goes.
	if is_modular() and not _load_variants(era_id):
		era_root.free()
		return null

	_clear_current_era()

	era_root.name = "Era_%s" % era_id
	(temple_root if is_modular() else self as Node3D).add_child(era_root)
	current_era_id = era_id
	current_era_root = era_root

	if is_modular():
		_era_nodes = nodes_by_name
		_move_surveyed_nodes()
		_show_terrain(era_id)
		_free_colliders()
		_assemble()
		if _colliders_wanted:
			build_wall_colliders(_collider_host if is_instance_valid(_collider_host) else null)
	else:
		upgrade_landscape_multimeshes(era_root)

	if auto_frame_camera:
		var viewport := get_viewport()
		if viewport != null:
			var cam := viewport.get_camera_3d()
			if cam != null:
				frame_era_camera(cam, era_id)

	era_loaded.emit(era_id, era_root)
	return era_root


## Generates StaticBody3D colliders. Right-handed 1:1 coordinate match with Three.js, scaled from
## amos by AMAH (0.48 m).
## A modular pack has its own solids for each era in data/colliders.json: load_era() builds them again
## after this has been called once, and this returns null while no era is loaded. Other packs have
## BoxShape3D walls from dimensions.json WALL_COLLIDERS.
func build_wall_colliders(parent: Node3D = null) -> StaticBody3D:
	var host: Node3D = parent if is_instance_valid(parent) else self
	_collider_host = host
	_colliders_wanted = true
	_free_colliders()

	if not _colliders_by_era.is_empty():
		return _build_era_colliders(host) if current_era_root != null else null

	var raw_colliders: Variant = dimensions.get("WALL_COLLIDERS", dimensions.get("wallColliders", []))
	if not (raw_colliders is Array):
		push_warning("TemplePackLoader: dimensions.json contains no WALL_COLLIDERS array.")
		return null

	var amah_m: float = get_amah_meters()
	var body := StaticBody3D.new()
	body.name = "TempleWallColliders"

	var index: int = 0
	for item in raw_colliders:
		if not (item is Dictionary):
			continue
		var bx: Variant = item.get("x")
		var by: Variant = item.get("y")
		var bz: Variant = item.get("z")
		if not (bx is Array and by is Array and bz is Array):
			continue
		if bx.size() < 2 or by.size() < 2 or bz.size() < 2:
			continue

		var x0: float = float(bx[0])
		var x1: float = float(bx[1])
		var y0: float = float(by[0])
		var y1: float = float(by[1])
		var z0: float = float(bz[0])
		var z1: float = float(bz[1])

		var box_size := Vector3(absf(x1 - x0), absf(y1 - y0), absf(z1 - z0)) * amah_m
		if box_size.x <= 0.0001 or box_size.y <= 0.0001 or box_size.z <= 0.0001:
			continue

		var center := Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5) * amah_m

		var shape := BoxShape3D.new()
		shape.size = box_size

		var shape_node := CollisionShape3D.new()
		shape_node.name = "WallCollider_%03d" % index
		shape_node.shape = shape
		shape_node.position = center
		body.add_child(shape_node)
		_remember_box(shape_node, center, box_size)
		index += 1

	host.add_child(body)
	collider_body = body
	_scale_colliders()
	return body


## Empty or "all" selects every era. Each result includes a localized section badge.
func source_sections(era: String = "", lang: String = "") -> Dictionary:
	var sections := {"torah": [], "archaeology": []}
	for source_id in sources_by_id:
		var source := get_source(source_id, lang)
		if era != "" and era != "all" and source.era != "all" and source.era != era:
			continue
		var key := "archaeology" if source.category == "archaeology" else "torah"
		sections[key].append(source)
	return sections


func get_sequence(sequence_id: String, era: String = "") -> Dictionary:
	var selected := current_era_id if era.is_empty() else era
	var catalog: Dictionary = sequences.get("byEra", {}).get(selected, sequences.get("AVODAH_SEQUENCES", {}))
	return catalog.get(sequence_id, {})


## Stage indices are zero-based. Includes cameraAmos and both language blocks.
func select_stage(sequence_id: String, index: int) -> Dictionary:
	var stages: Array = get_sequence(sequence_id).get("stages", [])
	if index < 0 or index >= stages.size():
		return {}
	var stage: Dictionary = stages[index]
	stage_changed.emit(sequence_id, index, stage)
	return stage


func _zone_index(areas: Array, x: float, z: float) -> int:
	for i in range(areas.size() - 1, -1, -1):
		var area: Dictionary = areas[i]
		if area.get("unbounded", false) or (x >= area.x0 and x <= area.x1 and z >= area.z0 and z <= area.z1):
			return int(area.zone)
	var inside := false
	var previous: Dictionary = kedushah.cityOutline.back()
	for point in kedushah.cityOutline:
		if (previous.z > z) != (point.z > z) and x < previous.x + (z - previous.z) * (point.x - previous.x) / (point.z - previous.z):
			inside = not inside
		previous = point
	return int(kedushah.jerusalem if inside else kedushah.outside)


## Plan coordinates in amos. The last matching area wins, including shared edges.
func get_kedushah_zone(x: float, z: float, role: String = "all", era: String = "") -> Dictionary:
	var selected := current_era_id if era.is_empty() else era
	for plan in kedushah.get("plans", []):
		if plan.era != selected:
			continue
		var matches := true
		for choice in plan.when:
			if current_shittah.get(choice.key, _zone_defaults.get(choice.key)) != choice.value:
				matches = false
				break
		if not matches:
			continue
		var zone: Dictionary = kedushah.zones[_zone_index(plan.areas, x, z)]
		var law: Dictionary = zone.korbanosLaw
		for strip in kedushah.strips:
			if strip.era == selected and strip.zoneId == zone.id and x >= strip.xMin and x <= strip.xMax \
					and z >= strip.zMin and z < strip.zMaxExclusive:
				law = strip.korbanosLaw
				break
		for entry in zone.access:
			if entry.role == role:
				return {"era": selected, "zone": zone, "role": role, "access": entry.access,
					"rule": entry.rule, "korbanosLaw": law}
	return {}


## Call on movement or role changes. Crossing into Tzafon changes the law within a zone.
func update_kedushah_zone(x: float, z: float, role: String = "all") -> Dictionary:
	var result := get_kedushah_zone(x, z, role)
	if result != _last_zone:
		_last_zone = result
		zone_changed.emit(result)
	return result


## Returns bilingual English or Hebrew title, summary, dimension, and citations for source_id.
func get_source(source_id: String, lang: String = "") -> Dictionary:
	if not sources_by_id.has(source_id):
		return {}

	var entry: Dictionary = sources_by_id[source_id]
	var effective_lang: String = lang if not lang.is_empty() else language
	var use_hebrew: bool = effective_lang == "he"

	var he_block: Dictionary = {}
	if entry.has("he") and entry["he"] is Dictionary:
		he_block = entry["he"]
	elif entry.has("hebrew") and entry["hebrew"] is Dictionary:
		he_block = entry["hebrew"]

	var title_en: String = str(entry.get("titleEn", source_id))
	var title_he: String = str(entry.get("titleHe", title_en))

	var summary: String = str(entry.get("summary", ""))
	var citations: Array = entry.get("citations", [])
	var dimension: String = str(entry.get("dimension", ""))
	var reconciliation: String = str(entry.get("reconciliation", ""))
	var sub_details: Array = entry.get("subDetails", [])

	if use_hebrew and not he_block.is_empty():
		summary = str(he_block.get("summary", summary))
		if he_block.has("citations") and he_block["citations"] is Array:
			citations = he_block["citations"]
		if he_block.has("dimension"):
			dimension = str(he_block["dimension"])
		if he_block.has("reconciliation"):
			reconciliation = str(he_block["reconciliation"])
		if he_block.has("subDetails") and he_block["subDetails"] is Array:
			sub_details = he_block["subDetails"]

	return {
		"id": str(entry.get("id", source_id)),
		"era": entry.get("era", "bayis_shlishi"),
		"section": ("הקשר ארכאולוגי" if use_hebrew else "Archaeological Context") \
				if entry.get("category") == "archaeology" else ("מקורות התורה" if use_hebrew else "Torah Sources"),
		"category": str(entry.get("category", "")),
		"lang": "he" if use_hebrew else "en",
		"title": title_he if use_hebrew else title_en,
		"title_en": title_en,
		"title_he": title_he,
		"dimension": dimension,
		"summary": summary,
		"citations": citations,
		"reconciliation": reconciliation,
		"sub_details": sub_details,
		"focus_amos": entry.get("focusAmos", {}),
	}


## Positions and orients a Godot Camera3D from eras.json (overview or named highlight).
## Camera coordinates in eras.json are in amos and converted to meters via AMAH (0.48 m).
func frame_era_camera(camera: Camera3D, era_id: String, highlight_id: String = "") -> bool:
	if camera == null:
		push_warning("TemplePackLoader: frame_era_camera() called with null Camera3D.")
		return false
	if not eras_by_id.has(era_id):
		push_warning("TemplePackLoader: Unknown era_id '%s'." % era_id)
		return false

	var era_spec: Dictionary = eras_by_id[era_id]
	var cam_data: Dictionary = {}

	if not highlight_id.is_empty():
		var highlights: Variant = era_spec.get("highlights", [])
		if highlights is Array:
			for h in highlights:
				if h is Dictionary and str(h.get("id", "")) == highlight_id:
					if h.get("cameraAmos") is Dictionary:
						cam_data = h["cameraAmos"]
					break
		if cam_data.is_empty():
			push_warning("TemplePackLoader: Highlight '%s' not found in era '%s'; using overview camera." % [highlight_id, era_id])

	if cam_data.is_empty() and era_spec.get("overviewCameraAmos") is Dictionary:
		cam_data = era_spec["overviewCameraAmos"]

	if cam_data.is_empty():
		return false

	var pos_arr: Variant = cam_data.get("pos")
	var target_arr: Variant = cam_data.get("target")
	if not (pos_arr is Array and target_arr is Array) or pos_arr.size() < 3 or target_arr.size() < 3:
		return false

	var pos_m := amos_to_meters(Vector3(float(pos_arr[0]), float(pos_arr[1]), float(pos_arr[2])))
	var target_m := amos_to_meters(Vector3(float(target_arr[0]), float(target_arr[1]), float(target_arr[2])))

	camera.fov = float(cam_data.get("fov", DEFAULT_CAMERA_FOV))

	if pos_m.distance_squared_to(target_m) < 1e-6:
		camera.position = pos_m
		return true

	var forward: Vector3 = (target_m - pos_m).normalized()
	var up_vec: Vector3 = Vector3.FORWARD if absf(forward.dot(Vector3.UP)) > 0.999 else Vector3.UP

	if camera.is_inside_tree():
		camera.look_at_from_position(pos_m, target_m, up_vec)
	else:
		camera.transform = Transform3D(Basis.looking_at(forward, up_vec), pos_m)

	return true


## Returns the localized EraText block ("en" or "he") for era_id.
func get_era_text(era_id: String, lang: String = "") -> Dictionary:
	if not eras_by_id.has(era_id):
		return {}
	var effective_lang: String = lang if not lang.is_empty() else language
	var era_spec: Dictionary = eras_by_id[era_id]
	if era_spec.has(effective_lang) and era_spec[effective_lang] is Dictionary:
		return era_spec[effective_lang]
	if era_spec.has("en") and era_spec["en"] is Dictionary:
		return era_spec["en"]
	return {}


## Converts a position vector from amos to Godot meters (right-handed 1:1). After
## apply_amah_standard() this gives the place in the Temple at its new size.
func amos_to_meters(amos_pos: Vector3) -> Vector3:
	return _temple_transform() * (amos_pos * get_amah_meters())


## True when the pack keeps terrain, eras and Shittah variants in separate GLBs.
func is_modular() -> bool:
	return not assemblies.is_empty()


## Shows the Temple according to a set of Shittah answers, such as {"menorahBranches": "curved"}.
## A question that is left out gets its default answer. Variant GLBs load the first time they are
## needed, and the scene changes only once all of them are ready. The answers stay in force when the
## era changes. Returns false, and changes nothing, if a file fails to load or the pack is not modular.
func apply_shittah(options: Dictionary) -> bool:
	if not is_modular():
		push_warning("TemplePackLoader: apply_shittah() needs a modular engine-pack.")
		return false

	var previous: Dictionary = current_shittah
	current_shittah = _merge_with_defaults(options)
	# Without an era there is nothing to change yet. load_era() applies the answers.
	if current_era_root == null:
		return true
	if not _load_variants(current_era_id):
		current_shittah = previous
		return false
	_assemble()
	return true


## Sets the length of the amah, for example "rav_chaim_naeh" or "chazon_ish". This scales the Temple
## and its colliders about the Even HaShtiyah at once, without loading anything. Terrain, surveyed
## structures, cameras and the player keep their size. The choice stays in force when the era changes.
## Returns false, and changes nothing, if the pack does not have that standard. In a pack that is not
## modular the terrain is part of each era and would grow with it, so those packs have none.
func apply_amah_standard(standard_id: String) -> bool:
	var standards: Dictionary = assemblies.get("amahStandards", {})
	if not standards.has(standard_id):
		push_warning("TemplePackLoader: This engine-pack has no amah standard '%s'." % standard_id)
		return false
	current_amah_standard = standard_id
	temple_scale = float(standards[standard_id]["meters"]) / float(assemblies["baseAmahMeters"])
	temple_root.transform = _temple_transform()
	_scale_colliders()
	return true


## Loads a GLB and lists its nodes under the names they have in the file. Godot renames a node if
## another has its name already, or if the name has a character such as ":".
func _load_glb(glb_path: String, nodes_by_name: Dictionary = {}) -> Node3D:
	var gltf_doc := GLTFDocument.new()
	var gltf_state := GLTFState.new()
	var instancing := InstancingSupport.new()
	GLTFDocument.register_gltf_document_extension(instancing)
	var err: Error = gltf_doc.append_from_file(glb_path, gltf_state, 0, glb_path.get_base_dir())
	var generated: Node = gltf_doc.generate_scene(gltf_state) if err == OK else null
	GLTFDocument.unregister_gltf_document_extension(instancing)
	if err != OK:
		push_error("TemplePackLoader: Failed to parse GLB '%s' (error %d)." % [glb_path, err])
		return null

	if generated == null:
		push_error("TemplePackLoader: GLTFDocument.generate_scene() returned null for '%s'." % glb_path)
		return null

	# GLTFState.get_scene_node() is no use here: Godot has replaced the mesh nodes by now.
	var scene_nodes: Dictionary = {} # the unique name that Godot gave -> Node3D
	for node in generated.find_children("*", "Node3D", true, false):
		scene_nodes[String(node.name)] = node
	var gltf_nodes: Array[GLTFNode] = gltf_state.get_nodes()
	for i in gltf_nodes.size():
		var node: Node3D = scene_nodes.get(gltf_nodes[i].resource_name)
		if node == null:
			continue
		var original_name: String = gltf_nodes[i].original_name
		if not original_name.is_empty():
			if not nodes_by_name.has(original_name):
				nodes_by_name[original_name] = []
			nodes_by_name[original_name].append(node)
		var extensions: Dictionary = gltf_state.json["nodes"][i].get("extensions", {})
		if extensions.has(INSTANCING) and node is MeshInstance3D and node.mesh != null:
			# Godot may suffix duplicate node names (e.g. a grove and its first LOD).
			if LANDSCAPE_ASSET_MAP.has(original_name):
				node.set_meta("landscape_batch", original_name)
			_add_instances(node, gltf_state, extensions[INSTANCING].get("attributes", {}))

	if generated is Node3D:
		return generated as Node3D
	var root := Node3D.new()
	root.add_child(generated)
	return root


## Draws the mesh of a node at every place that EXT_mesh_gpu_instancing lists. The node itself stays.
func _add_instances(node: MeshInstance3D, gltf_state: GLTFState, attributes: Dictionary) -> void:
	var places: Array[Transform3D] = _read_instances(gltf_state, attributes)
	var colors: PackedColorArray = _read_colors(gltf_state, attributes.get("_COLOR_0", -1))
	if places.is_empty():
		push_warning("TemplePackLoader: Cannot read the instances of '%s'." % node.name)
		return

	var multimesh := MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	# A mesh may have room for more colors than it has instances.
	multimesh.use_colors = colors.size() >= places.size()
	multimesh.mesh = node.mesh
	multimesh.instance_count = places.size()
	for i in places.size():
		multimesh.set_instance_transform(i, places[i])
	if multimesh.use_colors:
		for i in places.size():
			multimesh.set_instance_color(i, colors[i])
		for surface in node.mesh.get_surface_count():
			var material := node.mesh.surface_get_material(surface) as BaseMaterial3D
			if material != null:
				material.vertex_color_use_as_albedo = true

	var instances := MultiMeshInstance3D.new()
	instances.name = "Instances"
	instances.multimesh = multimesh
	node.add_child(instances)
	node.mesh = null


static func _read_instances(gltf_state: GLTFState, attributes: Dictionary) -> Array[Transform3D]:
	var moves: PackedFloat32Array = _read_floats(gltf_state, attributes.get("TRANSLATION", -1))
	var turns: PackedFloat32Array = _read_floats(gltf_state, attributes.get("ROTATION", -1))
	var sizes: PackedFloat32Array = _read_floats(gltf_state, attributes.get("SCALE", -1))
	var places: Array[Transform3D] = []
	for i in maxi(maxi(moves.size() / 3, turns.size() / 4), sizes.size() / 3):
		var basis := Basis.IDENTITY
		if not turns.is_empty():
			basis = Basis(Quaternion(turns[i * 4], turns[i * 4 + 1], turns[i * 4 + 2], turns[i * 4 + 3]).normalized())
		if not sizes.is_empty():
			basis = basis * Basis.from_scale(Vector3(sizes[i * 3], sizes[i * 3 + 1], sizes[i * 3 + 2]))
		var origin := Vector3.ZERO
		if not moves.is_empty():
			origin = Vector3(moves[i * 3], moves[i * 3 + 1], moves[i * 3 + 2])
		places.append(Transform3D(basis, origin))
	return places


static func _read_colors(gltf_state: GLTFState, accessor_index: int) -> PackedColorArray:
	var numbers: PackedFloat32Array = _read_floats(gltf_state, accessor_index)
	var colors := PackedColorArray()
	if numbers.is_empty():
		return colors
	var channels: int = 4 if gltf_state.json["accessors"][accessor_index]["type"] == "VEC4" else 3
	for at in range(0, numbers.size(), channels):
		colors.append(Color(numbers[at], numbers[at + 1], numbers[at + 2]))
	return colors


## The numbers of an accessor, or nothing if it is not made of plain floats, as all of ours are.
static func _read_floats(gltf_state: GLTFState, accessor_index: int) -> PackedFloat32Array:
	if accessor_index < 0:
		return PackedFloat32Array()
	var accessor: Dictionary = gltf_state.json["accessors"][accessor_index]
	var channels: int = {"VEC3": 3, "VEC4": 4}.get(accessor["type"], 0)
	if accessor["componentType"] != 5126 or channels == 0 or not accessor.has("bufferView"):
		return PackedFloat32Array()
	var view: GLTFBufferView = gltf_state.get_buffer_views()[int(accessor["bufferView"])]
	if view.byte_stride > 0 and view.byte_stride != channels * 4:
		return PackedFloat32Array()
	var start: int = int(accessor.get("byteOffset", 0))
	return view.load_buffer_view_data(gltf_state).slice(start, start + int(accessor["count"]) * channels * 4).to_float32_array()


func _setup_solar_clock() -> void:
	if solar_clock == null:
		solar_clock = TempleSolarClock.new()
		solar_clock.name = "TempleSolarClock"
		solar_clock.solar_hour = TempleSolarClock.wrap_hour(solar_hour)
		solar_clock.solar_hour_changed.connect(_on_solar_hour_changed)
		add_child(solar_clock)
	if show_solar_hud and solar_hud == null:
		var layer := CanvasLayer.new()
		layer.name = "TempleSolarHudLayer"
		add_child(layer)
		solar_hud = TempleSolarHud.new()
		layer.add_child(solar_hud)
		solar_hud.set_language(language)
		solar_hud.bind(solar_clock)


func _on_solar_hour_changed(hour: float) -> void:
	solar_hour = hour
	solar_hour_changed.emit(hour)


func _exit_tree() -> void:
	_landscape_meshes.clear()


func _clear_current_era() -> void:
	# Modular terrain and its meshes live until the pack changes.
	if not is_modular():
		_landscape_meshes.clear()
	if current_era_root != null and is_instance_valid(current_era_root):
		current_era_root.get_parent().remove_child(current_era_root)
		current_era_root.queue_free()
	if _survey_root != null:
		for surveyed in _survey_root.get_children():
			_survey_root.remove_child(surveyed)
			surveyed.queue_free()
	_era_nodes = {}
	_hidden_nodes.clear()
	_moved_nodes.clear()
	current_era_root = null
	current_era_id = ""


# ------------------------------------------------------------------
# Modular packs: shared terrain, Shittah assembly, amah scale
# ------------------------------------------------------------------

## Returns false only if the modular data is there but cannot be used.
func _load_modular_data() -> bool:
	if is_modular():
		_clear_current_era()
		_free_colliders()
		for root: Node3D in [temple_root, terrain_root, _survey_root]:
			remove_child(root)
			root.queue_free()
		temple_root = null
		terrain_root = null
		_survey_root = null
	assemblies = {}
	current_shittah = {}
	current_amah_standard = ""
	temple_scale = 1.0
	_terrain_by_path = {}
	_variants_by_path = {}
	_colliders_by_era = {}

	var found: Variant = _read_listed_json("assemblies", "data/assemblies.json")
	if found == null:
		return true
	if not _is_valid_assemblies(found):
		push_error("TemplePackLoader: data/assemblies.json is not valid.")
		return false
	var colliders_json: Variant = _read_listed_json("colliders", "data/colliders.json")
	var colliders: Dictionary = colliders_json if colliders_json != null else {}
	if colliders.get("unit", "amos") != "amos" or colliders.get("removeBy", "baseIndex") != "baseIndex":
		push_error("TemplePackLoader: data/colliders.json has conventions that this loader does not know.")
		return false

	assemblies = found
	_colliders_by_era = colliders.get("eras", {})
	current_shittah = _merge_with_defaults({})
	temple_root = _add_root("TempleRoot")
	terrain_root = _add_root("TerrainRoot")
	_survey_root = _add_root("SurveyRoot")
	return true


## Reads an optional file, or returns null if the pack does not have it. If the pack has a manifest,
## only a file that it lists counts.
func _read_listed_json(key: String, default_rel_path: String) -> Variant:
	if not manifest.is_empty():
		var data_section: Variant = manifest.get("data", {})
		if not (data_section is Dictionary and data_section.has(key)):
			return null
	var path: String = _resolve_data_path(key, default_rel_path)
	return _read_json_dict(path) if not path.is_empty() and FileAccess.file_exists(path) else null


static func _is_valid_assemblies(data: Dictionary) -> bool:
	var pivot: Variant = data.get("scalePivotMeters")
	if not (pivot is Array and pivot.size() == 3) or float(data.get("baseAmahMeters", 0.0)) <= 0.0:
		return false
	var standards: Variant = data.get("amahStandards", {})
	if not (standards is Dictionary and data.get("defaults", {}) is Dictionary and data.get("rules", []) is Array
			and data.get("sharedLayers", []) is Array and data.get("unscaledNodes", []) is Array):
		return false
	for standard: Variant in standards.values():
		if not (standard is Dictionary) or float(standard.get("meters", 0.0)) <= 0.0:
			return false
	for rule: Variant in data.get("rules", []):
		if not (rule is Dictionary and rule.get("when") is Dictionary and rule["when"].has("eraId")):
			return false
	return true


func _add_root(root_name: String) -> Node3D:
	var root := Node3D.new()
	root.name = root_name
	add_child(root)
	return root


## The scale of the chosen amah about the Even HaShtiyah.
func _temple_transform() -> Transform3D:
	if temple_scale == 1.0:
		return Transform3D.IDENTITY
	var pivot: Array = assemblies["scalePivotMeters"]
	return Transform3D(Basis.from_scale(Vector3.ONE * temple_scale),
		Vector3(pivot[0], pivot[1], pivot[2]) * (1.0 - temple_scale))


func _merge_with_defaults(options: Dictionary) -> Dictionary:
	var merged: Dictionary = assemblies.get("defaults", {}).duplicate()
	for question: Variant in options:
		if merged.has(str(question)):
			merged[str(question)] = str(options[question])
		else:
			push_warning("TemplePackLoader: This engine-pack has no Shittah question '%s'." % question)
	return merged


func _matching_rules(era_id: String) -> Array[Dictionary]:
	var rules: Array[Dictionary] = []
	for rule: Dictionary in assemblies.get("rules", []):
		var matches := true
		for question: String in rule["when"]:
			var answer: Variant = era_id if question == "eraId" else current_shittah.get(question)
			if rule["when"][question] != answer:
				matches = false
				break
		if matches:
			rules.append(rule)
	return rules


## Loads a GLB of models/shared/ or models/shittos/ once and keeps it, hidden.
func _load_modular_glb(cache: Dictionary, relative: String, kind: String, section: String, parent: Node3D) -> bool:
	if cache.has(relative):
		return true
	var listed: bool = manifest.is_empty()
	var models: Variant = manifest.get("models", {})
	var entries: Variant = models.get(section, []) if models is Dictionary else []
	if entries is Array:
		for entry: Variant in entries:
			listed = listed or (entry is Dictionary and entry.get("path") == relative)
	var glb_path: String = safe_pack_path(pack_dir, relative, kind) if listed else ""
	if glb_path.is_empty() or not FileAccess.file_exists(glb_path):
		push_warning("TemplePackLoader: This engine-pack has no '%s'." % relative)
		return false
	var root: Node3D = _load_glb(glb_path)
	if root == null:
		return false
	root.name = relative.get_file().get_basename()
	root.visible = false
	parent.add_child(root)
	cache[relative] = root
	return true


func _load_variants(era_id: String) -> bool:
	for rule in _matching_rules(era_id):
		for relative: String in rule.get("mountGlbs", []):
			if not _load_modular_glb(_variants_by_path, relative, "shittah", "shittos", temple_root):
				push_error("TemplePackLoader: Cannot show this Shittah without '%s'." % relative)
				return false
	return true


## The terrain stays in memory. Eras that have none, such as the Mishkan, only hide it.
func _show_terrain(era_id: String) -> void:
	for layer: Dictionary in assemblies.get("sharedLayers", []):
		var relative: String = str(layer.get("path", ""))
		var wanted: bool = layer.get("eras", []).has(era_id)
		if wanted and not _terrain_by_path.has(relative):
			if _load_modular_glb(_terrain_by_path, relative, "shared", "shared", terrain_root):
				upgrade_landscape_multimeshes(_terrain_by_path[relative])
		if _terrain_by_path.has(relative):
			_terrain_by_path[relative].visible = wanted


## Upgrade loaded terrain or a supplied subtree, retaining each batch's instance buffer,
## visibility ranges, LOD bias and transforms. Absent optional assets leave the batch alone.
func upgrade_landscape_multimeshes(target_root: Node = null) -> void:
	if not use_sculpted_landscape:
		return
	if target_root == null:
		target_root = terrain_root if is_modular() else current_era_root
	if not is_instance_valid(target_root):
		return
	var tier := "hd" if TempleSolarClock.is_desktop_forward_plus() else "lite"
	var batches := target_root.find_children("*", "MultiMeshInstance3D", true, false)
	if target_root is MultiMeshInstance3D:
		batches.append(target_root)
	for batch: MultiMeshInstance3D in batches:
		if batch.multimesh == null:
			continue
		var batch_name := String(batch.name)
		# _add_instances() puts the MultiMesh on an "Instances" child of the named node.
		if batch_name == "Instances" and batch.get_parent() != null:
			var parent := batch.get_parent()
			batch_name = str(parent.get_meta("landscape_batch", parent.name))
		if not LANDSCAPE_ASSET_MAP.has(batch_name):
			continue
		var mesh := _landscape_mesh(LANDSCAPE_ASSET_MAP[batch_name], tier)
		if mesh != null:
			batch.multimesh.mesh = mesh


func _landscape_mesh(asset: String, tier: String) -> Mesh:
	# models.assets is optional. Only use canonical filenames from the map above,
	# never an arbitrary path supplied by a manifest or a node name.
	var relative := "models/assets/%s/%s.glb" % [tier, asset]
	var path := safe_pack_path(pack_dir, relative, "asset")
	if path.is_empty() or not FileAccess.file_exists(path):
		return null
	if _landscape_meshes.has(path):
		return _landscape_meshes[path]
	var source := _load_glb(path)
	if source == null:
		return null
	var combined := ArrayMesh.new()
	_append_landscape_surfaces(source, Transform3D.IDENTITY, combined, SOLID_ROCK_ASSETS.has(asset))
	source.free()
	if combined.get_surface_count() == 0:
		return null
	_landscape_meshes[path] = combined
	return combined


# Bake nested glTF transforms in asset space, keeping bark and canopy as separate
# material surfaces of one instanced mesh. The temporary scene never enters the tree.
# Each material is copied before it changes, so a resource shared with another scene stays as it was.
# `solid` (one of SOLID_ROCK_ASSETS) forces back-face culling on every surface.
static func _append_landscape_surfaces(node: Node, placement: Transform3D, combined: ArrayMesh, solid: bool = false) -> void:
	if node is Node3D:
		placement = placement * node.transform
	if node is MeshInstance3D and node.mesh != null:
		for surface in node.mesh.get_surface_count():
			var tool := SurfaceTool.new()
			tool.append_from(node.mesh, surface, placement)
			var material: Material = node.get_active_material(surface)
			if material is BaseMaterial3D:
				var surface_material := material.duplicate() as BaseMaterial3D
				if surface_material != null:
					surface_material.vertex_color_use_as_albedo = true
					if solid:
						surface_material.cull_mode = BaseMaterial3D.CULL_BACK
					material = surface_material
			tool.set_material(material)
			tool.commit(combined)
	for child in node.get_children():
		_append_landscape_surfaces(child, placement, combined, solid)


## Moves surveyed structures out of the Temple at their own size, so that the amah does not scale them.
func _move_surveyed_nodes() -> void:
	for surveyed: Variant in assemblies.get("unscaledNodes", []):
		for node: Node3D in _era_nodes.get(str(surveyed), []):
			var place: Transform3D = node.transform
			var ancestor: Node = node.get_parent()
			while ancestor is Node3D and ancestor != temple_root:
				place = ancestor.transform * place
				ancestor = ancestor.get_parent()
			node.get_parent().remove_child(node)
			_survey_root.add_child(node)
			node.transform = place


## Puts the current era in its own state, then applies every rule that matches the Shittah answers.
func _assemble() -> void:
	for node in _hidden_nodes:
		node.visible = true
	for node: Node3D in _moved_nodes:
		node.transform = _moved_nodes[node]
	_hidden_nodes.clear()
	_moved_nodes.clear()

	var rules: Array[Dictionary] = _matching_rules(current_era_id)
	var mounted: Dictionary = {}
	for rule in rules:
		for node_name: String in rule.get("hideNodes", []):
			# Several nodes may share a name: a vessel has one for its solids and one for its flames.
			for node in _find_era_nodes(node_name):
				if node.visible:
					node.visible = false
					_hidden_nodes.append(node)
		for move: Dictionary in rule.get("nodeTransformsAmos", []):
			for node in _find_era_nodes(str(move.get("node", ""))):
				if not _moved_nodes.has(node):
					_moved_nodes[node] = node.transform
				var amos: Variant = move.get("position")
				if amos is Array and amos.size() == 3:
					# The scale of the chosen amah comes from temple_root.
					node.position = Vector3(amos[0], amos[1], amos[2]) * float(assemblies["baseAmahMeters"])
				node.quaternion *= Quaternion(Vector3.UP, float(move.get("rotationYDeltaRadians", 0.0)))
		for relative: String in rule.get("mountGlbs", []):
			mounted[relative] = true
	for relative: String in _variants_by_path:
		_variants_by_path[relative].visible = mounted.has(relative)

	_apply_collider_deltas(rules)


func _find_era_nodes(node_name: String) -> Array:
	if not _era_nodes.has(node_name):
		push_warning("TemplePackLoader: Era '%s' has no node '%s', which assemblies.json names." % [current_era_id, node_name])
		_era_nodes[node_name] = []
	return _era_nodes[node_name]


# ------------------------------------------------------------------
# Colliders of modular packs
# ------------------------------------------------------------------

## Boxes become BoxShape3D. The other solids of the era are joined in one ConcavePolygonShape3D,
## except those that a Shittah may remove.
func _build_era_colliders(host: Node3D) -> StaticBody3D:
	if not (_colliders_by_era.get(current_era_id) is Dictionary):
		push_warning("TemplePackLoader: colliders.json has no era '%s'." % current_era_id)
		return null
	var era: Dictionary = _colliders_by_era[current_era_id]
	var removable: Dictionary = {}
	for delta: Dictionary in era.get("deltas", {}).values():
		for index: float in delta.get("remove", []):
			removable[int(index)] = true

	collider_body = StaticBody3D.new()
	collider_body.name = "TempleWallColliders"
	var faces := PackedVector3Array()
	var solids: Array = era.get("base", [])
	for i in solids.size():
		if removable.has(i):
			_removable_colliders[i] = _add_solid(solids[i])
		elif solids[i].has("shape"):
			faces.append_array(_solid_faces(solids[i]))
		else:
			_add_solid(solids[i])
	_add_faces(faces)
	host.add_child(collider_body)
	_scale_colliders()
	_apply_collider_deltas(_matching_rules(current_era_id))
	return collider_body


func _apply_collider_deltas(rules: Array[Dictionary]) -> void:
	if not is_instance_valid(collider_body):
		# None were built, or the caller freed the node that held them.
		_free_colliders()
		return
	for node: CollisionShape3D in _removable_colliders.values():
		if node != null:
			node.disabled = false
	for node in _shittah_colliders:
		collider_body.remove_child(node)
		node.queue_free()
	_shittah_colliders.clear()
	if _colliders_by_era.is_empty():
		return

	var deltas: Dictionary = _colliders_by_era.get(current_era_id, {}).get("deltas", {})
	var faces := PackedVector3Array()
	for rule in rules:
		var delta: Dictionary = deltas.get(rule.get("colliderDelta", ""), {})
		for index: float in delta.get("remove", []):
			if _removable_colliders.get(int(index)) != null:
				_removable_colliders[int(index)].disabled = true
		for solid: Dictionary in delta.get("add", []):
			if solid.has("shape"):
				faces.append_array(_solid_faces(solid))
			else:
				_shittah_colliders.append(_add_solid(solid))
	_shittah_colliders.append(_add_faces(faces))
	_shittah_colliders.assign(_shittah_colliders.filter(func(node: CollisionShape3D) -> bool: return node != null))
	for node in _shittah_colliders:
		_scale_collider(node)


func _free_colliders() -> void:
	if collider_body != null and is_instance_valid(collider_body):
		if collider_body.get_parent() != null:
			collider_body.get_parent().remove_child(collider_body)
		collider_body.queue_free()
	collider_body = null
	_removable_colliders.clear()
	_shittah_colliders.clear()


## Returns null for a solid without a volume.
func _add_solid(solid: Dictionary) -> CollisionShape3D:
	if solid.has("shape"):
		return _add_faces(_solid_faces(solid))
	var from := Vector3(solid["x0"], solid["y0"], solid["z0"]) * get_amah_meters()
	var to := Vector3(solid["x1"], solid["y1"], solid["z1"]) * get_amah_meters()
	var size: Vector3 = to - from
	if size.x <= 0.0001 or size.y <= 0.0001 or size.z <= 0.0001:
		return null
	var node := CollisionShape3D.new()
	node.shape = BoxShape3D.new()
	collider_body.add_child(node)
	_remember_box(node, (from + to) * 0.5, size)
	return node


func _add_faces(faces: PackedVector3Array) -> CollisionShape3D:
	if faces.is_empty():
		return null
	var node := CollisionShape3D.new()
	node.shape = ConcavePolygonShape3D.new()
	node.set_meta("faces", faces)
	collider_body.add_child(node)
	return node


func _remember_box(node: CollisionShape3D, center: Vector3, size: Vector3) -> void:
	node.set_meta("center", center)
	node.set_meta("size", size)


func _scale_colliders() -> void:
	if collider_body != null and is_instance_valid(collider_body):
		for node in collider_body.get_children():
			_scale_collider(node)


## Godot's physics does not support a scaled body, so the shapes take the scale themselves.
func _scale_collider(node: CollisionShape3D) -> void:
	if node.shape is BoxShape3D:
		node.shape.size = node.get_meta("size") * temple_scale
		node.position = _temple_transform() * (node.get_meta("center") as Vector3)
	else:
		node.shape.set_faces(_temple_transform() * (node.get_meta("faces") as PackedVector3Array))


## The triangles of a slope, column, curved step or heightfield in meters, at the pack's own amah.
func _solid_faces(solid: Dictionary) -> PackedVector3Array:
	var faces := PackedVector3Array()
	var x0: float = solid["x0"]
	var x1: float = solid["x1"]
	var y0: float = solid["y0"]
	var z0: float = solid["z0"]
	var z1: float = solid["z1"]
	match solid["shape"]:
		"slope":
			var on_x: bool = solid["axis"] == "x"
			var first: float = remap(x0 if on_x else z0, solid["from"], solid["to"], solid["fromY"], solid["toY"])
			var last: float = remap(x1 if on_x else z1, solid["from"], solid["to"], solid["fromY"], solid["toY"])
			_add_prism(faces, Vector2(x0, z0), Vector2(x1, z0), Vector2(x1, z1), Vector2(x0, z1), y0,
				first, last if on_x else first, last, first if on_x else last)
		"circle":
			_add_ring(faces, solid, 0.0, -PI, 16)
		"semicircle":
			_add_ring(faces, solid, solid.get("innerRadius", 0.0), -PI / 2.0, 8)
		"heightfield":
			var cell := Vector2((x1 - x0) / float(solid["nx"]), (z1 - z0) / float(solid["nz"]))
			var rows: Array = solid["rows"]
			# Most rows repeat the one before, so a run goes on until a row lacks it.
			var open: Dictionary = {} # the four numbers of a run -> the row where it starts
			for z in rows.size() + 1:
				var next: Dictionary = {}
				if z < rows.size():
					for run: Array in rows[z]:
						var key := Vector4(run[0], run[1], run[2], run[3])
						next[key] = open.get(key, z)
				for run: Vector4 in open:
					if next.has(run):
						continue
					var west: float = x0 + run.x * cell.x
					var east: float = x0 + run.y * cell.x
					var north: float = z0 + float(open[run]) * cell.y
					var south: float = z0 + float(z) * cell.y
					var top_west: float = run.z - run.w / 2.0
					var top_east: float = top_west + (run.y - run.x) * run.w
					_add_prism(faces, Vector2(west, north), Vector2(east, north), Vector2(east, south), Vector2(west, south),
						y0, top_west, top_east, top_east, top_west)
				open = next
		_:
			push_warning("TemplePackLoader: Unknown collider shape '%s'." % solid["shape"])
	return faces


## Sides from the angle "start" to its opposite, measured from +X to +Z.
func _add_ring(faces: PackedVector3Array, solid: Dictionary, inner: float, start: float, sides: int) -> void:
	var center := Vector2(solid["cx"], solid["cz"])
	var radius: float = solid["radius"]
	var top: float = solid["y1"]
	for i in sides:
		var a := Vector2.from_angle(lerpf(start, -start, float(i) / sides))
		var b := Vector2.from_angle(lerpf(start, -start, float(i + 1) / sides))
		_add_prism(faces, center + a * inner, center + a * radius, center + b * radius, center + b * inner,
			solid["y0"], top, top, top, top)


## A block over four (x, z) corners in amos, clockwise seen from above, with the top height of each.
func _add_prism(faces: PackedVector3Array, a: Vector2, b: Vector2, c: Vector2, d: Vector2,
		y0: float, top_a: float, top_b: float, top_c: float, top_d: float) -> void:
	if maxf(maxf(top_a, top_b), maxf(top_c, top_d)) <= y0:
		return
	var amah_m: float = get_amah_meters()
	var corners := PackedVector3Array([
		Vector3(a.x, y0, a.y) * amah_m, Vector3(b.x, y0, b.y) * amah_m,
		Vector3(c.x, y0, c.y) * amah_m, Vector3(d.x, y0, d.y) * amah_m,
		Vector3(a.x, maxf(top_a, y0), a.y) * amah_m, Vector3(b.x, maxf(top_b, y0), b.y) * amah_m,
		Vector3(c.x, maxf(top_c, y0), c.y) * amah_m, Vector3(d.x, maxf(top_d, y0), d.y) * amah_m,
	])
	for i in range(0, PRISM_FACES.size(), 3):
		var p: Vector3 = corners[PRISM_FACES[i]]
		var q: Vector3 = corners[PRISM_FACES[i + 1]]
		var r: Vector3 = corners[PRISM_FACES[i + 2]]
		# The tip of a slope and the middle of a column have triangles without an area.
		if (q - p).cross(r - p).length_squared() > 1e-12:
			faces.append(p)
			faces.append(q)
			faces.append(r)


## Only the configured pack root may carry a scheme (res:// or user://).
static func safe_pack_path(root: String, relative: String, kind: String) -> String:
	var patterns := {
		"manifest": "^manifest\\.json\\z",
		"data": "^data/[A-Za-z0-9_-]+\\.json\\z",
		"era": "^models/eras/[A-Za-z0-9_-]+\\.glb\\z",
		"kli": "^models/keilim/[A-Za-z0-9_-]+\\.glb\\z",
		"asset": "^models/assets/(hd|lite)/[A-Za-z0-9_-]+\\.glb\\z",
		"shared": "^models/shared/[A-Za-z0-9_-]+\\.glb\\z",
		"shittah": "^models/shittos/[A-Za-z0-9_-]+\\.glb\\z",
	}
	if root.is_empty() or not patterns.has(kind) or RegEx.create_from_string(patterns[kind]).search(relative) == null:
		push_error("Rejected unsafe pack path")
		return ""
	var base := root.simplify_path()
	var resolved := base.path_join(relative).simplify_path()
	if not resolved.begins_with(base if base.ends_with("/") else base + "/"):
		push_error("Pack path escapes root")
		return ""
	# simplify_path is lexical. Reject links in each component before opening.
	var parent := base
	for component in relative.split("/"):
		var directory := DirAccess.open(parent)
		if directory == null or directory.is_link(component):
			return ""
		parent = parent.path_join(component)
	return resolved


func _resolve_data_path(key: String, default_rel_path: String) -> String:
	var data_section: Variant = manifest.get("data", manifest.get("files", {}))
	if data_section is Dictionary and data_section.has(key):
		var entry: Variant = data_section[key]
		if entry is String and not entry.is_empty():
			return safe_pack_path(pack_dir, entry, "data")
		if entry is Dictionary:
			var rel: String = str(entry.get("path", ""))
			if not rel.is_empty():
				return safe_pack_path(pack_dir, rel, "data")
	return safe_pack_path(pack_dir, default_rel_path, "data")


func _resolve_era_glb_path(era_id: String) -> String:
	var models_section: Variant = manifest.get("models", {})
	var eras_manifest: Variant = models_section.get("eras", null) if models_section is Dictionary else null
	if eras_manifest == null:
		eras_manifest = manifest.get("eras", [])
	if eras_manifest is Array:
		for item in eras_manifest:
			if item is Dictionary and str(item.get("id", "")) == era_id:
				var rel: String = str(item.get("glb", item.get("path", "")))
				if not rel.is_empty():
					return safe_pack_path(pack_dir, rel, "era")
	elif eras_manifest is Dictionary and eras_manifest.has(era_id):
		var val: Variant = eras_manifest[era_id]
		if val is String and not val.is_empty():
			return safe_pack_path(pack_dir, val, "era")
		if val is Dictionary:
			var rel_path: String = str(val.get("glb", val.get("path", "")))
			if not rel_path.is_empty():
				return safe_pack_path(pack_dir, rel_path, "era")

	return safe_pack_path(pack_dir, "models/eras/%s.glb" % era_id, "era")


func _read_json(file_path: String) -> Variant:
	if file_path.is_empty() or not FileAccess.file_exists(file_path):
		push_warning("TemplePackLoader: JSON file not found at '%s'." % file_path)
		return null
	var text: String = FileAccess.get_file_as_string(file_path)
	if text.is_empty():
		return null
	var parsed: Variant = JSON.parse_string(text)
	if parsed == null:
		push_error("TemplePackLoader: Invalid JSON in '%s'." % file_path)
	return parsed


func _read_json_dict(file_path: String) -> Dictionary:
	var parsed: Variant = _read_json(file_path)
	return parsed if parsed is Dictionary else {}


func _index_records_by_id(raw: Variant, array_keys: Array[String]) -> Dictionary:
	var indexed: Dictionary = {}
	var list: Array = []

	if raw is Array:
		list = raw
	elif raw is Dictionary:
		for key in array_keys:
			if raw.has(key) and raw[key] is Array:
				list = raw[key]
				break
		if list.is_empty():
			# Support dictionary already keyed by record id.
			for k in raw.keys():
				var v: Variant = raw[k]
				if v is Dictionary and (v.has("id") or v.has("en") or v.has("titleEn")):
					indexed[str(k)] = v
			return indexed

	for item in list:
		if item is Dictionary and item.has("id"):
			indexed[str(item["id"])] = item
	return indexed
