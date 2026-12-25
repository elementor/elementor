<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Every widget style class a definition's copies can render, so the editor reads names instead of building them.
 */
class Widget_Style_Class_Map {
	const DEFAULTS_KEY = 'defaults';
	const PRESETS_KEY = 'presets';
	const VARIANTS_KEY = 'variants';
	const PROPS_KEY = 'props';
	const CUSTOM_CSS_KEY = 'custom_css';
	const RAW_KEY = 'raw';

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

		foreach ( Style_Sections::get_presets( $definition ) as $preset ) {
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

	/**
	 * A part whose style prints nothing (an option that keeps the defaults) gets no class.
	 */
	private static function get_part_styles( $part_styles ): array {
		if ( ! is_array( $part_styles ) ) {
			return [];
		}

		return array_filter( $part_styles, fn ( $style ) => self::has_declarations( $style ) );
	}

	private static function has_declarations( $style ): bool {
		foreach ( $style[ self::VARIANTS_KEY ] ?? [] as $variant ) {
			if ( ! empty( $variant[ self::PROPS_KEY ] ) || ! empty( $variant[ self::CUSTOM_CSS_KEY ][ self::RAW_KEY ] ) ) {
				return true;
			}
		}

		return false;
	}
}
