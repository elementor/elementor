<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy stores its preset choices in `widget.values.presets` (preset id => option id), like the editor's `preset-values.ts`.
 */
class Preset_Values {
	const VALUES_KEY = 'values';
	const PRESETS_KEY = 'presets';

	/**
	 * @return array<string, string>
	 */
	public static function get_defaults( array $definition ): array {
		$defaults = [];

		foreach ( self::get_presets( $definition ) as $preset ) {
			$defaults[ $preset['id'] ] = $preset['default'];
		}

		return $defaults;
	}

	/**
	 * A missing or unknown stored option falls back to the preset's default.
	 *
	 * @return array<string, string>
	 */
	public static function get_active( array $definition, array $widget_marker ): array {
		$stored = $widget_marker[ self::VALUES_KEY ][ self::PRESETS_KEY ] ?? [];
		$stored = is_array( $stored ) ? $stored : [];
		$active = [];

		foreach ( self::get_presets( $definition ) as $preset ) {
			$option_ids = array_column( $preset['options'], 'id' );
			$stored_option = $stored[ $preset['id'] ] ?? null;

			$active[ $preset['id'] ] = in_array( $stored_option, $option_ids, true ) ? $stored_option : $preset['default'];
		}

		return $active;
	}

	/**
	 * @return array[] The definition's presets in panel order, as a list.
	 */
	public static function get_presets( array $definition ): array {
		return array_values( Style_Sections::get_presets( $definition ) );
	}
}
