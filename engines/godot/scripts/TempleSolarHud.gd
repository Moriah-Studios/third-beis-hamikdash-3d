# SPDX-License-Identifier: GPL-3.0-or-later
# Time-of-day panel for the 24-hour Jerusalem solar clock: an HSlider (0.0 to 23.75, step 0.25), an
# "HH:MM · window" label, and five quick-preset buttons, one for each halachic window.
#
# Usage:
#   var hud := TempleSolarHud.new()
#   canvas_layer.add_child(hud)
#   hud.bind(solar_clock)        # a TempleSolarClock
#   hud.set_language("he")       # "en" or "he"; Hebrew switches the panel to right-to-left
#
# TemplePackLoader builds and binds this panel automatically when show_solar_hud is true.

class_name TempleSolarHud
extends Control

const TITLE_EN: String = "Time of day"
const TITLE_HE: String = "שעה ביום"

var language: String = "en"
var clock: TempleSolarClock = null

var _panel: PanelContainer = null
var _title: Label = null
var _time_label: Label = null
var _slider: HSlider = null
var _preset_buttons: Array[Button] = []


func _init() -> void:
	name = "TempleSolarHud"
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_build()


## Connects the panel to a TempleSolarClock and shows its current hour.
func bind(solar_clock: TempleSolarClock) -> void:
	if clock != null and clock.solar_hour_changed.is_connected(_on_clock_hour_changed):
		clock.solar_hour_changed.disconnect(_on_clock_hour_changed)
	clock = solar_clock
	if clock != null:
		clock.solar_hour_changed.connect(_on_clock_hour_changed)
		_on_clock_hour_changed(clock.solar_hour)
	_refresh_text()


## Switches the labels to "en" or "he". Hebrew mode lays the panel out right-to-left.
func set_language(lang: String) -> void:
	language = "he" if lang == "he" else "en"
	_refresh_text()


func _build() -> void:
	_panel = PanelContainer.new()
	_panel.name = "SolarPanel"
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	_panel.custom_minimum_size = Vector2(560.0, 0.0)
	_panel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_panel.offset_bottom = -16.0
	add_child(_panel)

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.06, 0.09, 0.82)
	style.border_color = Color(1.0, 0.82, 0.32, 0.55)
	style.set_border_width_all(1)
	style.set_corner_radius_all(10)
	style.set_content_margin_all(12.0)
	_panel.add_theme_stylebox_override("panel", style)

	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 8)
	_panel.add_child(column)

	_title = Label.new()
	_title.name = "SolarTitle"
	_title.add_theme_color_override("font_color", Color(1.0, 0.82, 0.32))
	column.add_child(_title)

	_time_label = Label.new()
	_time_label.name = "SolarTimeLabel"
	_time_label.add_theme_font_size_override("font_size", 20)
	column.add_child(_time_label)

	_slider = HSlider.new()
	_slider.name = "SolarHourSlider"
	_slider.min_value = TempleSolarClock.MIN_SOLAR_HOUR
	_slider.max_value = TempleSolarClock.MAX_SOLAR_HOUR
	_slider.step = TempleSolarClock.SOLAR_HOUR_STEP
	_slider.value = TempleSolarClock.DEFAULT_SOLAR_HOUR
	_slider.custom_minimum_size = Vector2(0.0, 24.0)
	_slider.value_changed.connect(_on_slider_changed)
	column.add_child(_slider)

	var presets := HFlowContainer.new()
	presets.name = "SolarPresets"
	presets.add_theme_constant_override("h_separation", 6)
	presets.add_theme_constant_override("v_separation", 6)
	column.add_child(presets)

	for window in range(TempleSolarClock.WINDOW_NAMES_EN.size()):
		var button := Button.new()
		button.name = "SolarPreset%d" % window
		button.focus_mode = Control.FOCUS_NONE
		button.pressed.connect(_on_preset_pressed.bind(window))
		presets.add_child(button)
		_preset_buttons.append(button)

	_refresh_text()


func _refresh_text() -> void:
	if _panel == null:
		return
	var hebrew: bool = language == "he"
	_panel.layout_direction = Control.LAYOUT_DIRECTION_RTL if hebrew else Control.LAYOUT_DIRECTION_LTR
	_title.text = TITLE_HE if hebrew else TITLE_EN
	for window in range(_preset_buttons.size()):
		_preset_buttons[window].text = TempleSolarClock.window_name(window, language)
	var hour: float = clock.solar_hour if clock != null else TempleSolarClock.DEFAULT_SOLAR_HOUR
	_time_label.text = TempleSolarClock.describe_hour(hour, language)
	# The slider always runs left to right, like a clock face.
	_slider.layout_direction = Control.LAYOUT_DIRECTION_LTR
	_slider.set_value_no_signal(clampf(hour, TempleSolarClock.MIN_SOLAR_HOUR, TempleSolarClock.MAX_SOLAR_HOUR))


func _on_clock_hour_changed(hour: float) -> void:
	if _slider == null:
		return
	_slider.set_value_no_signal(clampf(hour, TempleSolarClock.MIN_SOLAR_HOUR, TempleSolarClock.MAX_SOLAR_HOUR))
	_time_label.text = TempleSolarClock.describe_hour(hour, language)


func _on_slider_changed(value: float) -> void:
	var hour: float = roundf(value / TempleSolarClock.SOLAR_HOUR_STEP) * TempleSolarClock.SOLAR_HOUR_STEP
	if clock != null:
		clock.set_solar_hour(hour)
	else:
		_time_label.text = TempleSolarClock.describe_hour(hour, language)


func _on_preset_pressed(window: int) -> void:
	if clock != null:
		clock.set_lighting_preset(window)
