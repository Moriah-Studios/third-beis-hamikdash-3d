# SPDX-License-Identifier: GPL-3.0-or-later
# Interactive Sacred Vessels (Keilim) Studio controller for Godot 4.
#
# Loads any exported `models/keilim/<kli_id>.glb` alongside `data/keilim.json`,
# recursively discovers every `kli-part-<part_id>` node, caches its assembled Vector3
# position, and drives smooth Exploded View choreography + Halachic part highlight & focus.
#
# Compression:
#   Default Keilim GLBs use EXT_meshopt_compression + KHR_mesh_quantization (preserving every
#   `kli-part-*` node name and hierarchy). For Godot 4.3's built-in GLTFDocument, use the
#   `-godot.zip` release archive or export with `npm run export:engine -- --no-meshopt`.

class_name KeilimStudioController
extends Node3D

const PART_NODE_PREFIX: String = "kli-part-"

signal kli_loaded(kli_id: String, metadata: Dictionary)
signal part_selected(part_id: String, focus_data: Dictionary)

## Path to the exported engine-pack folder (contains data/keilim.json and models/keilim/).
@export var pack_dir: String = "res://engine-pack"

## Sacred vessel ID loaded automatically on _ready() when auto_load_on_ready is true.
@export_enum("aron_habris", "menorah", "shulchan", "mizbeach_hazahav", "kiyor", "mizbeach_haolah")
var initial_kli: String = "aron_habris"

## Active display language for bilingual part labels and citations ("en" or "he").
@export_enum("en", "he") var language: String = "en"

## Automatically load keilim.json and initial_kli when entering the scene tree.
@export var auto_load_on_ready: bool = true

## Exponential interpolation speed for exploded view transitions (matches web Studio = 9.5).
@export var explode_smooth_speed: float = 9.5

## Highlight overlay color applied to the currently selected kli part.
@export var highlight_color: Color = Color(1.0, 0.82, 0.32, 0.28)

## Emission energy for the selected part highlight overlay.
@export var highlight_emission_energy: float = 0.65

var keilim_by_id: Dictionary = {}
var current_kli_id: String = ""
var current_kli_root: Node3D = null
var selected_part_id: String = ""

var _part_nodes: Dictionary = {}          # part_id (String) -> Node3D
var _part_base_positions: Dictionary = {} # part_id (String) -> Vector3
var _part_specs: Dictionary = {}          # part_id (String) -> Dictionary
var _target_explode: float = 0.0
var _current_explode: float = 0.0
var _highlight_material: StandardMaterial3D = null


func _ready() -> void:
	_init_highlight_material()
	if not auto_load_on_ready:
		return
	load_catalog()
	if not initial_kli.is_empty():
		load_kli(initial_kli)


func _process(delta: float) -> void:
	var diff: float = _target_explode - _current_explode
	if absf(diff) <= 0.0001:
		return

	var alpha: float = 1.0 - exp(-minf(delta, 0.1) * explode_smooth_speed)
	_current_explode += diff * alpha
	if absf(_target_explode - _current_explode) <= 0.0001:
		_current_explode = _target_explode
	_apply_explode_positions(_current_explode)


## Loads data/keilim.json containing metadata and per-part explodeOffset vectors (in meters).
func load_catalog() -> bool:
	keilim_by_id.clear()
	var json_path: String = TemplePackLoader.safe_pack_path(pack_dir, "data/keilim.json", "data")
	if json_path.is_empty() or not FileAccess.file_exists(json_path):
		push_warning("KeilimStudioController: keilim.json not found at '%s'." % json_path)
		return false

	var raw_text: String = FileAccess.get_file_as_string(json_path)
	var parsed: Variant = JSON.parse_string(raw_text)
	if parsed == null:
		push_error("KeilimStudioController: Invalid JSON in '%s'." % json_path)
		return false

	var items: Array = []
	var parts_by_kli: Dictionary = {}

	if parsed is Array:
		items = parsed
	elif parsed is Dictionary:
		if parsed.has("partsByKli") and parsed["partsByKli"] is Dictionary:
			parts_by_kli = parsed["partsByKli"]
		if parsed.has("keilim") and parsed["keilim"] is Array:
			items = parsed["keilim"]
		elif parsed.has("vessels") and parsed["vessels"] is Array:
			items = parsed["vessels"]
		else:
			for k in parsed.keys():
				if parsed[k] is Dictionary and (parsed[k].has("id") or parsed[k].has("parts")):
					items.append(parsed[k])

	for item in items:
		if not (item is Dictionary):
			continue
		var kid: String = str(item.get("id", ""))
		if kid.is_empty():
			continue
		var entry: Dictionary = item.duplicate(true)
		if (not entry.has("parts") or not (entry["parts"] is Array)) and parts_by_kli.has(kid):
			entry["parts"] = parts_by_kli[kid]
		keilim_by_id[kid] = entry

	return not keilim_by_id.is_empty()


## Dynamically loads models/keilim/<kli_id>.glb, discovers all kli-part-* nodes, and caches base poses.
func load_kli(kli_id: String) -> Node3D:
	if kli_id.is_empty():
		push_error("KeilimStudioController: kli_id must not be empty.")
		return null

	if keilim_by_id.is_empty():
		load_catalog()

	var glb_path: String = TemplePackLoader.safe_pack_path(pack_dir, "models/keilim/%s.glb" % kli_id, "kli")
	if glb_path.is_empty() or not FileAccess.file_exists(glb_path):
		push_error("KeilimStudioController: Kli GLB not found at '%s'." % glb_path)
		return null

	var gltf_doc := GLTFDocument.new()
	var gltf_state := GLTFState.new()
	var err: Error = gltf_doc.append_from_file(glb_path, gltf_state, 0, glb_path.get_base_dir())
	if err != OK:
		push_error("KeilimStudioController: Failed to load '%s' (error %d)." % [glb_path, err])
		return null

	var generated: Node = gltf_doc.generate_scene(gltf_state)
	if generated == null:
		push_error("KeilimStudioController: generate_scene() returned null for '%s'." % glb_path)
		return null

	_clear_current_kli()

	var kli_root: Node3D
	if generated is Node3D:
		kli_root = generated as Node3D
	else:
		kli_root = Node3D.new()
		kli_root.add_child(generated)

	kli_root.name = "Kli_%s" % kli_id
	add_child(kli_root)

	current_kli_id = kli_id
	current_kli_root = kli_root
	_target_explode = 0.0
	_current_explode = 0.0

	_index_part_specs(kli_id)
	_discover_part_nodes_recursive(kli_root)

	kli_loaded.emit(kli_id, keilim_by_id.get(kli_id, {}))
	return kli_root


## Drives smooth exploded-view choreography (factor clamped to 0.0..1.0).
## Set immediate = true to snap without interpolation.
func set_explode(factor: float, immediate: bool = false) -> void:
	_target_explode = clampf(factor, 0.0, 1.0)
	if immediate:
		_current_explode = _target_explode
		_apply_explode_positions(_current_explode)


## Returns the current interpolated explode factor (0.0..1.0).
func get_explode() -> float:
	return _current_explode


## Highlights the specified part (empty string clears selection) and optionally frames a Camera3D on it.
## Returns { "part_id", "info", "target": Vector3, "distance": float } or empty Dictionary on clear.
func select_part(part_id: String, camera: Camera3D = null) -> Dictionary:
	if not selected_part_id.is_empty() and _part_nodes.has(selected_part_id):
		_set_part_highlight(_part_nodes[selected_part_id], false)

	selected_part_id = ""
	if part_id.is_empty():
		part_selected.emit("", {})
		return {}

	if not _part_nodes.has(part_id):
		push_warning("KeilimStudioController: Part '%s' not found in loaded vessel '%s'." % [part_id, current_kli_id])
		return {}

	selected_part_id = part_id
	var part_node: Node3D = _part_nodes[part_id]
	_set_part_highlight(part_node, true)

	var focus: Dictionary = _compute_part_focus(part_id, part_node)
	var result: Dictionary = {
		"part_id": part_id,
		"info": get_part_info(part_id),
		"target": focus["target"],
		"distance": focus["distance"],
	}

	if camera != null:
		_frame_camera_on_focus(camera, focus["target"], focus["distance"])

	part_selected.emit(part_id, result)
	return result


## Returns all discovered kli-part-* IDs in the currently loaded vessel.
func get_part_ids() -> PackedStringArray:
	var ids := PackedStringArray()
	for k in _part_nodes.keys():
		ids.append(str(k))
	return ids


## Returns localized metadata for a single part ("en" or "he").
func get_part_info(part_id: String, lang: String = "") -> Dictionary:
	if not _part_specs.has(part_id):
		return {"id": part_id, "name": part_id}

	var spec: Dictionary = _part_specs[part_id]
	var effective_lang: String = lang if not lang.is_empty() else language
	return {
		"id": part_id,
		"name": _pick_bilingual(spec.get("name"), effective_lang, part_id),
		"measure": _pick_bilingual(spec.get("measure"), effective_lang, ""),
		"detail": _pick_bilingual(spec.get("detail"), effective_lang, ""),
		"citation": _pick_bilingual(spec.get("citation"), effective_lang, ""),
		"explode_offset": _vec3_from_array(spec.get("explodeOffset")),
		"xray_shell": bool(spec.get("xrayShell", false)),
	}


func _init_highlight_material() -> void:
	_highlight_material = StandardMaterial3D.new()
	_highlight_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_highlight_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_highlight_material.albedo_color = highlight_color
	_highlight_material.emission_enabled = true
	_highlight_material.emission = Color(highlight_color.r, highlight_color.g, highlight_color.b, 1.0)
	_highlight_material.emission_energy_multiplier = highlight_emission_energy
	_highlight_material.cull_mode = BaseMaterial3D.CULL_BACK


func _clear_current_kli() -> void:
	selected_part_id = ""
	_part_nodes.clear()
	_part_base_positions.clear()
	_part_specs.clear()
	if current_kli_root != null and is_instance_valid(current_kli_root):
		remove_child(current_kli_root)
		current_kli_root.queue_free()
	current_kli_root = null
	current_kli_id = ""


func _index_part_specs(kli_id: String) -> void:
	_part_specs.clear()
	var kli_meta: Variant = keilim_by_id.get(kli_id)
	if not (kli_meta is Dictionary):
		return
	var parts_arr: Variant = kli_meta.get("parts", [])
	if not (parts_arr is Array):
		return
	for p in parts_arr:
		if p is Dictionary and p.has("id"):
			_part_specs[str(p["id"])] = p


func _discover_part_nodes_recursive(node: Node) -> void:
	if node is Node3D and node.name.begins_with(PART_NODE_PREFIX):
		var part_id: String = node.name.substr(PART_NODE_PREFIX.length())
		var node_3d := node as Node3D
		_part_nodes[part_id] = node_3d
		_part_base_positions[part_id] = node_3d.position

	for child in node.get_children():
		_discover_part_nodes_recursive(child)


func _apply_explode_positions(factor: float) -> void:
	for part_id in _part_nodes.keys():
		var part_node: Node3D = _part_nodes[part_id]
		if not is_instance_valid(part_node):
			continue
		var base_pos: Vector3 = _part_base_positions.get(part_id, Vector3.ZERO)
		var spec: Dictionary = _part_specs.get(part_id, {})
		var offset_m: Vector3 = _vec3_from_array(spec.get("explodeOffset"))
		part_node.position = base_pos + offset_m * factor


func _set_part_highlight(node: Node, enabled: bool) -> void:
	if node is MeshInstance3D:
		(node as MeshInstance3D).material_overlay = _highlight_material if enabled else null
	for child in node.get_children():
		_set_part_highlight(child, enabled)


func _compute_part_focus(part_id: String, part_node: Node3D) -> Dictionary:
	# Evaluate bounding box at the target exploded offset so framing anticipates motion cleanly.
	var saved_pos: Vector3 = part_node.position
	var base_pos: Vector3 = _part_base_positions.get(part_id, Vector3.ZERO)
	var spec: Dictionary = _part_specs.get(part_id, {})
	var offset_m: Vector3 = _vec3_from_array(spec.get("explodeOffset"))
	part_node.position = base_pos + offset_m * _target_explode

	var bounds_state := {"has_box": false, "aabb": AABB()}
	_accumulate_world_aabb(part_node, bounds_state)
	part_node.position = saved_pos

	var target: Vector3 = part_node.global_position
	var radius: float = 0.35
	if bounds_state["has_box"]:
		var box: AABB = bounds_state["aabb"]
		target = box.get_center()
		radius = box.size.length() * 0.5

	if spec.has("focusOffset"):
		target += _vec3_from_array(spec["focusOffset"])

	var distance: float = clampf(radius * 2.85 + 0.35, 0.82, 6.5)
	return {"target": target, "distance": distance}


func _accumulate_world_aabb(node: Node, state: Dictionary) -> void:
	if node is VisualInstance3D and (node as VisualInstance3D).visible:
		var vi := node as VisualInstance3D
		var local_aabb: AABB = vi.get_aabb()
		if local_aabb.size.length_squared() > 0.0:
			var world_aabb: AABB = vi.global_transform * local_aabb
			if not state["has_box"]:
				state["aabb"] = world_aabb
				state["has_box"] = true
			else:
				state["aabb"] = (state["aabb"] as AABB).merge(world_aabb)

	for child in node.get_children():
		_accumulate_world_aabb(child, state)


func _frame_camera_on_focus(camera: Camera3D, target: Vector3, distance: float) -> void:
	var view_dir: Vector3 = camera.global_position - target
	if view_dir.length_squared() < 1e-4:
		view_dir = Vector3(0.55, 0.35, 0.75)
	var desired_pos: Vector3 = target + view_dir.normalized() * distance
	var forward: Vector3 = (target - desired_pos).normalized()
	var up_vec: Vector3 = Vector3.FORWARD if absf(forward.dot(Vector3.UP)) > 0.999 else Vector3.UP

	if camera.is_inside_tree():
		camera.look_at_from_position(desired_pos, target, up_vec)
	else:
		camera.transform = Transform3D(Basis.looking_at(forward, up_vec), desired_pos)


func _vec3_from_array(raw: Variant) -> Vector3:
	if raw is Array and raw.size() >= 3:
		return Vector3(float(raw[0]), float(raw[1]), float(raw[2]))
	return Vector3.ZERO


func _pick_bilingual(raw: Variant, lang: String, fallback: String) -> String:
	if raw is Dictionary:
		if raw.has(lang):
			return str(raw[lang])
		if raw.has("en"):
			return str(raw["en"])
	elif raw is String:
		return raw
	return fallback
