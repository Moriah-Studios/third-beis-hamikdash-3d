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

class_name TemplePackLoader
extends Node3D

const DEFAULT_AMAH: float = 0.48
const DEFAULT_CAMERA_FOV: float = 50.0

signal pack_loaded(manifest: Dictionary)
signal era_loaded(era_id: String, era_root: Node3D)

## Path to the exported engine-pack folder (contains manifest.json, data/, and models/).
@export var pack_dir: String = "res://engine-pack"

## Era loaded automatically on _ready() when auto_load_on_ready is enabled.
@export var initial_era: String = "bayis_shlishi"

## Active display language for bilingual Torah metadata ("en" or "he").
@export_enum("en", "he") var language: String = "en"

## Automatically load JSON metadata and initial_era when entering the scene tree.
@export var auto_load_on_ready: bool = true

## Automatically generate StaticBody3D BoxShape3D wall colliders from dimensions.json.
@export var auto_build_colliders: bool = true

## Automatically frame the viewport's active Camera3D after loading an era.
@export var auto_frame_camera: bool = true

var manifest: Dictionary = {}
var dimensions: Dictionary = {}
var eras_by_id: Dictionary = {}
var sources_by_id: Dictionary = {}

var current_era_id: String = ""
var current_era_root: Node3D = null
var collider_body: StaticBody3D = null


func _ready() -> void:
	if not auto_load_on_ready:
		return
	if not load_pack_data():
		return
	if auto_build_colliders:
		build_wall_colliders()
	if not initial_era.is_empty():
		load_era(initial_era)


## Loads manifest.json, data/eras.json, data/sources.json, and data/dimensions.json.
func load_pack_data() -> bool:
	manifest = _read_json_dict(safe_pack_path(pack_dir, "manifest.json", "manifest"))
	if manifest.is_empty():
		push_warning("TemplePackLoader: manifest.json missing or empty in '%s'; falling back to default paths." % pack_dir)

	var eras_raw: Variant = _read_json(_resolve_data_path("eras", "data/eras.json"))
	eras_by_id = _index_records_by_id(eras_raw, ["TEMPLE_ERAS", "eras", "items"])

	var sources_raw: Variant = _read_json(_resolve_data_path("sources", "data/sources.json"))
	sources_by_id = _index_records_by_id(sources_raw, ["sources", "entries", "items"])

	dimensions = _read_json_dict(_resolve_data_path("dimensions", "data/dimensions.json"))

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

	var gltf_doc := GLTFDocument.new()
	var gltf_state := GLTFState.new()
	var err: Error = gltf_doc.append_from_file(glb_path, gltf_state, 0, glb_path.get_base_dir())
	if err != OK:
		push_error("TemplePackLoader: Failed to parse GLB '%s' (error %d)." % [glb_path, err])
		return null

	var generated: Node = gltf_doc.generate_scene(gltf_state)
	if generated == null:
		push_error("TemplePackLoader: GLTFDocument.generate_scene() returned null for '%s'." % glb_path)
		return null

	_clear_current_era()

	var era_root: Node3D
	if generated is Node3D:
		era_root = generated as Node3D
	else:
		era_root = Node3D.new()
		era_root.add_child(generated)

	era_root.name = "Era_%s" % era_id
	add_child(era_root)
	current_era_id = era_id
	current_era_root = era_root

	if auto_frame_camera:
		var viewport := get_viewport()
		if viewport != null:
			var cam := viewport.get_camera_3d()
			if cam != null:
				frame_era_camera(cam, era_id)

	era_loaded.emit(era_id, era_root)
	return era_root


## Generates StaticBody3D + BoxShape3D wall colliders from dimensions.json WALL_COLLIDERS.
## Right-handed 1:1 coordinate match with Three.js, scaled from amos by AMAH (0.48 m).
func build_wall_colliders(parent: Node3D = null) -> StaticBody3D:
	var host: Node3D = parent if parent != null else self

	if collider_body != null and is_instance_valid(collider_body):
		collider_body.queue_free()
		collider_body = null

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
		index += 1

	host.add_child(body)
	collider_body = body
	return body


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
		"era": str(entry.get("era", "")),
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

	var amah_m: float = get_amah_meters()
	var pos_m := Vector3(float(pos_arr[0]), float(pos_arr[1]), float(pos_arr[2])) * amah_m
	var target_m := Vector3(float(target_arr[0]), float(target_arr[1]), float(target_arr[2])) * amah_m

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


## Converts a position vector from amos to Godot meters (right-handed 1:1).
func amos_to_meters(amos_pos: Vector3) -> Vector3:
	return amos_pos * get_amah_meters()


func _clear_current_era() -> void:
	if current_era_root != null and is_instance_valid(current_era_root):
		remove_child(current_era_root)
		current_era_root.queue_free()
	current_era_root = null
	current_era_id = ""


## Only the configured pack root may carry a scheme (res:// or user://).
static func safe_pack_path(root: String, relative: String, kind: String) -> String:
	var patterns := {
		"manifest": "^manifest\\.json\\z",
		"data": "^data/[A-Za-z0-9_-]+\\.json\\z",
		"era": "^models/eras/[A-Za-z0-9_-]+\\.glb\\z",
		"kli": "^models/keilim/[A-Za-z0-9_-]+\\.glb\\z",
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
