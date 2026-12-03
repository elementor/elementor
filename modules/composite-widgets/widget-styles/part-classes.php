<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget styles each part of a copy gets, in cascade order: its default, then each active preset option that
 * styles it. `get()` is the class names copies render; the editor's `getPartClasses()` reads the same class map.
 */
class Part_Classes {
	const CLASS_KEY = 'class';
	const SOURCE_KEY = 'source';
	const PRESET_KEY = 'preset';
	const OPTION_KEY = 'option';
	const VARIANTS_KEY = 'variants';
	const SOURCE_DEFAULT = 'default';
	const SOURCE_PRESET = 'preset';

	/**
	 * @return array<string, string[]> Part name => class names.
	 */
	public static function get( array $definition, array $widget_marker ): array {
		return array_map(
			fn ( array $entries ) => array_column( $entries, self::CLASS_KEY ),
			self::get_entries( $definition, $widget_marker )
		);
	}

	/**
	 * @return array<string, array<int, array{class: string, source: string, preset?: string, option?: string}>> Part name => its layers.
	 */
	public static function get_entries( array $definition, array $widget_marker ): array {
		$map = Widget_Style_Class_Map::build( $definition );
		$entries = [];

		foreach ( $map[ Widget_Style_Class_Map::DEFAULTS_KEY ] as $part => $class_name ) {
			$entries[ $part ][] = [
				self::CLASS_KEY => $class_name,
				self::SOURCE_KEY => self::SOURCE_DEFAULT,
			];
		}

		foreach ( Preset_Values::get_active( $definition, $widget_marker ) as $preset_id => $option_id ) {
			foreach ( $map[ Widget_Style_Class_Map::PRESETS_KEY ][ $preset_id ][ $option_id ] ?? [] as $part => $class_name ) {
				$entries[ $part ][] = [
					self::CLASS_KEY => $class_name,
					self::SOURCE_KEY => self::SOURCE_PRESET,
					self::PRESET_KEY => $preset_id,
					self::OPTION_KEY => $option_id,
				];
			}
		}

		return $entries;
	}
}
