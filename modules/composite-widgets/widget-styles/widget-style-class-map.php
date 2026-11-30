<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Every widget style class a definition's copies can render, so the editor reads names instead of building them.
 */
class Widget_Style_Class_Map {
	const DEFAULTS_KEY = 'defaults';
	const PRESETS_KEY = 'presets';

	/**
	 * @return array{defaults: array<string, string>, presets: array<string, array<string, array<string, string>>>}
	 */
	public static function build( array $definition ): array {
		$widget_id = $definition['id'];
		$map = [
			self::DEFAULTS_KEY => [],
			self::PRESETS_KEY => [],
		];

		foreach ( array_keys( self::get_part_styles( $definition['style']['defaults'] ?? null ) ) as $part ) {
			$map[ self::DEFAULTS_KEY ][ $part ] = Widget_Style_Class_Names::get_part_class_name( $widget_id, $part );
		}

		foreach ( self::get_presets( $definition ) as $preset ) {
			foreach ( $preset['options'] as $option ) {
				foreach ( array_keys( self::get_part_styles( $option['styles'] ?? null ) ) as $part ) {
					$map[ self::PRESETS_KEY ][ $preset['id'] ][ $option['id'] ][ $part ] = Widget_Style_Class_Names::get_preset_option_class_name(
						$widget_id,
						$part,
						$preset['id'],
						$option['id']
					);
				}
			}
		}

		return $map;
	}

	private static function get_part_styles( $part_styles ): array {
		return is_array( $part_styles ) ? $part_styles : [];
	}

	private static function get_presets( array $definition ): array {
		$appearance = $definition['style']['appearance'] ?? [];

		return is_array( $appearance ) ? $appearance : [];
	}
}
