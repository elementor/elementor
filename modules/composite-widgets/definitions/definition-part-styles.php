<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The part styles a definition holds: `style.defaults.<part>` and `style.appearance.<i>.options.<j>.styles.<part>`.
 * Elementor Pro's `manage-widget` walks them through `map()` too: keep the signature, and deprecate before changing it.
 */
class Definition_Part_Styles {
	const STYLE_KEY = 'style';
	const DEFAULTS_KEY = 'defaults';
	const APPEARANCE_KEY = 'appearance';
	const OPTIONS_KEY = 'options';
	const OPTION_STYLES_KEY = 'styles';

	/**
	 * Presets, options and part-style maps that aren't arrays are left as they are, for validation to report.
	 *
	 * @param array    $definition
	 * @param callable $map Gets each part style and its definition path (as validation errors report it),
	 *                      and returns the style to keep: `callable(mixed $part_style, string $path): mixed`.
	 */
	public static function map( array $definition, callable $map ): array {
		$style = $definition[ self::STYLE_KEY ] ?? null;

		if ( ! is_array( $style ) ) {
			return $definition;
		}

		if ( is_array( $style[ self::DEFAULTS_KEY ] ?? null ) ) {
			self::map_part_styles( $style[ self::DEFAULTS_KEY ], self::STYLE_KEY . '.' . self::DEFAULTS_KEY, $map );
		}

		if ( is_array( $style[ self::APPEARANCE_KEY ] ?? null ) ) {
			self::map_presets( $style[ self::APPEARANCE_KEY ], $map );
		}

		$definition[ self::STYLE_KEY ] = $style;

		return $definition;
	}

	private static function map_presets( array &$presets, callable $map ): void {
		foreach ( $presets as $preset_index => &$preset ) {
			if ( ! is_array( $preset ) || ! is_array( $preset[ self::OPTIONS_KEY ] ?? null ) ) {
				continue;
			}

			foreach ( $preset[ self::OPTIONS_KEY ] as $option_index => &$option ) {
				if ( ! is_array( $option ) || ! is_array( $option[ self::OPTION_STYLES_KEY ] ?? null ) ) {
					continue;
				}

				$path = implode( '.', [ self::STYLE_KEY, self::APPEARANCE_KEY, $preset_index, self::OPTIONS_KEY, $option_index, self::OPTION_STYLES_KEY ] );

				self::map_part_styles( $option[ self::OPTION_STYLES_KEY ], $path, $map );
			}

			unset( $option );
		}

		unset( $preset );
	}

	private static function map_part_styles( array &$part_styles, string $path, callable $map ): void {
		foreach ( $part_styles as $part => &$part_style ) {
			$part_style = $map( $part_style, "{$path}.{$part}" );
		}

		unset( $part_style );
	}
}
