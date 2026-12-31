<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Definition_Error_Codes {
	const DEFINITION_INVALID = 'widget_definition_invalid';
	const DEFINITION_KEY_UNKNOWN = 'widget_definition_key_unknown';
	const DUPLICATE_ID = 'widget_definition_duplicate_id';
	const TEMPLATE_NODE_INVALID = 'widget_template_node_invalid';
	const PART_INVALID = 'widget_part_invalid';
	const PART_MISSING = 'widget_part_missing';
	const PART_DUPLICATE = 'widget_part_duplicate';
	const PART_TYPE_NOT_ALLOWED = 'widget_part_type_not_allowed';
	const SLOT_INVALID = 'widget_slot_invalid';
	const SLOT_CONTENT_PART = 'widget_slot_content_part';
	const ELEMENT_TYPE_NOT_FOUND = 'widget_element_type_not_found';
	const REPEATER_ITEM_SHAPE_MISMATCH = 'widget_repeater_item_shape_mismatch';
	const REPEATER_NESTED = 'widget_repeater_nested';
	const REPEATER_DUPLICATE = 'widget_repeater_duplicate';
	const REPEATER_RANGE_INVALID = 'widget_repeater_range_invalid';
	const REPEATER_PROTOTYPE_INVALID = 'widget_repeater_prototype_invalid';
	const REPEATER_FIELD_OUTSIDE_ITEM = 'widget_repeater_field_outside_item';
	const REPEATER_FOLLOWS_INVALID = 'widget_repeater_follows_invalid';
	const TEMPLATE_SETTINGS_INVALID = 'widget_template_settings_invalid';
	const TEMPLATE_STYLE_INVALID = 'widget_template_style_invalid';
	const TEMPLATE_EDITOR_SETTINGS_INVALID = 'widget_template_editor_settings_invalid';
	const TEMPLATE_INTERACTIONS_INVALID = 'widget_template_interactions_invalid';
	const TEMPLATE_INTERACTIONS_TOO_MANY = 'widget_template_interactions_too_many';
	const GLOBAL_REFERENCE_NOT_ALLOWED = 'widget_global_reference_not_allowed';
	const TARGET_PART_NOT_FOUND = 'widget_target_part_not_found';
	const TARGET_PROP_NOT_FOUND = 'widget_target_prop_not_found';
	const TARGET_PART_IS_ROOT = 'widget_target_root';
	const TARGET_SETTING_NOT_FOUND = 'widget_target_setting_not_found';
	const SETTINGS_UNSUPPORTED = 'widget_settings_unsupported';
	const SETTING_KEY_INVALID = 'widget_setting_key_invalid';
	const SETTING_INVALID = 'widget_setting_invalid';
	const SETTING_DEFAULT_INVALID = 'widget_setting_default_invalid';
	const SETTING_CONTROL_INVALID = 'widget_setting_control_invalid';
	const EVENTS_UNSUPPORTED = 'widget_events_unsupported';
	const EVENT_INVALID = 'widget_event_invalid';
	const INITIAL_STATE_INVALID = 'widget_initial_state_invalid';
	const REMOVABLE_PART_INVALID = 'widget_removable_part_invalid';
	const REMOVED_PART_INVALID = 'widget_removed_part_invalid';
	const PRESET_STYLE_INVALID = 'widget_preset_style_invalid';
	const PRESET_DEFAULT_INVALID = 'widget_preset_default_invalid';
	const PRESETS_LIMIT_EXCEEDED = 'widget_presets_limit_exceeded';
	const PRESET_OPTIONS_LIMIT_EXCEEDED = 'widget_preset_options_limit_exceeded';
	const QUICK_EDIT_INVALID = 'widget_quick_edit_invalid';
	const STYLE_SECTION_INVALID = 'widget_style_section_invalid';
	const STYLE_FIELD_INVALID = 'widget_style_field_invalid';
	const INTERACTIONS_INVALID = 'widget_interactions_invalid';
}
