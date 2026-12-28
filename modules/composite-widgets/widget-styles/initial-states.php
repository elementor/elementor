<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Prop_Type;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Resolved_Widget_Settings;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The class states a copy's repeated parts start in. The editor's `getInitialStateClasses()` follows the same rule.
 */
class Initial_States {
	const FIRST_POSITION = 1;

	private Native_Widgets $native_widgets;

	private Resolved_Widget_Settings $resolved_settings;

	public function __construct( Native_Widgets $native_widgets, Resolved_Widget_Settings $resolved_settings ) {
		$this->native_widgets = $native_widgets;
		$this->resolved_settings = $resolved_settings;
	}

	/**
	 * @param string                $root_id
	 * @param array                 $definition
	 * @param array                 $widget_marker
	 * @param array<string, string> $parts Part names by element id, in document order.
	 *
	 * @return array<string, string[]> Element id => state classes.
	 */
	public function get_classes( string $root_id, array $definition, array $widget_marker, array $parts ): array {
		$classes = [];

		foreach ( $definition[ Widget_Definition::INITIAL_STATES_KEY ] ?? [] as $initial_state ) {
			$item_ids = array_keys( $parts, $initial_state[ Widget_Definition::INITIAL_STATE_PART_KEY ], true );

			if ( empty( $item_ids ) ) {
				continue;
			}

			$position = $this->get_position( $root_id, $widget_marker, $initial_state[ Widget_Definition::INITIAL_STATE_SETTING_KEY ] );
			$nearest_position = max( self::FIRST_POSITION, min( $position, count( $item_ids ) ) );
			$item_id = $item_ids[ $nearest_position - self::FIRST_POSITION ];

			$classes[ $item_id ][] = $initial_state[ Widget_Definition::INITIAL_STATE_STATE_KEY ];
		}

		return $classes;
	}

	/**
	 * Without a usable number the setting's default is used, as the editor does.
	 */
	private function get_position( string $root_id, array $widget_marker, string $setting ): int {
		$stored = $widget_marker[ Widget_Markers::CONFIG_KEY ][ $setting ] ?? null;
		$position = null === $stored || $this->can_hold_number( $stored )
			? $this->resolved_settings->get( $root_id, $widget_marker )[ $setting ] ?? null
			: null;

		return (int) ( is_numeric( $position ) ? $position : $this->get_default_position( $widget_marker['id'], $setting ) );
	}

	private function can_hold_number( $stored ): bool {
		return Dynamic_Prop_Type::is_dynamic_prop_value( $stored )
			|| Number_Prop_Type::get_key() === ( $stored['$$type'] ?? null );
	}

	private function get_default_position( string $widget_id, string $setting ) {
		$prop_type = $this->native_widgets->get_settings_schema( $widget_id )[ $setting ] ?? null;
		$default = $prop_type ? $prop_type->get_default() : null;

		return $default['value'] ?? self::FIRST_POSITION;
	}
}
