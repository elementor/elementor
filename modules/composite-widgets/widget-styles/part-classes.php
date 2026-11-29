<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget style classes each part of a copy renders: its default, then each active preset option that styles it.
 * Same result as the editor's `getPartClasses()`.
 */
class Part_Classes {
	/**
	 * @return array<string, string[]> Part name => class names.
	 */
	public static function get( array $definition, array $widget_marker ): array {
		$widget_id = $definition['id'];
		$classes = [];

		foreach ( array_keys( self::get_defaults( $definition ) ) as $part ) {
			$classes[ $part ][] = Widget_Style_Class_Names::get_part_class_name( $widget_id, $part );
		}

		$active = Preset_Values::get_active( $definition, $widget_marker );

		foreach ( $definition['style']['appearance'] ?? [] as $preset ) {
			$option = self::find_option( $preset, $active[ $preset['id'] ] ?? null );

			foreach ( array_keys( $option['styles'] ?? [] ) as $part ) {
				$classes[ $part ][] = Widget_Style_Class_Names::get_preset_option_class_name( $widget_id, $part, $preset['id'], $option['id'] );
			}
		}

		return $classes;
	}

	private static function get_defaults( array $definition ): array {
		$defaults = $definition['style']['defaults'] ?? [];

		return is_array( $defaults ) ? $defaults : [];
	}

	private static function find_option( array $preset, ?string $option_id ): ?array {
		foreach ( $preset['options'] ?? [] as $option ) {
			if ( ( $option['id'] ?? null ) === $option_id ) {
				return $option;
			}
		}

		return null;
	}
}
