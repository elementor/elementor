<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget style classes each part of a copy renders: its default, then each active preset option that styles it.
 * The editor's `getPartClasses()` reads the same class map.
 */
class Part_Classes {
	/**
	 * @return array<string, string[]> Part name => class names.
	 */
	public static function get( array $definition, array $widget_marker ): array {
		$map = Widget_Style_Class_Map::build( $definition );
		$classes = [];

		foreach ( $map[ Widget_Style_Class_Map::DEFAULTS_KEY ] as $part => $class_name ) {
			$classes[ $part ][] = $class_name;
		}

		foreach ( Preset_Values::get_active( $definition, $widget_marker ) as $preset_id => $option_id ) {
			foreach ( $map[ Widget_Style_Class_Map::PRESETS_KEY ][ $preset_id ][ $option_id ] ?? [] as $part => $class_name ) {
				$classes[ $part ][] = $class_name;
			}
		}

		return $classes;
	}
}
