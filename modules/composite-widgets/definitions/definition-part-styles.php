<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The part styles a definition holds: `style.defaults.<part>` and each preset option's `styles.<part>`
 * (`style.sections.<i>.fields.<j>.options.<k>.styles.<part>`).
 * Elementor Pro's `manage-widget` walks them through `map()` too: keep the signature, and deprecate before changing it.
 */
class Definition_Part_Styles {
	const STYLE_KEY = 'style';
	const DEFAULTS_KEY = 'defaults';
	/**
	 * @deprecated 4.5.0 Presets live in `style.sections`; read them through `Style_Sections`. Kept for Elementor Pro's patch merger.
	 */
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

		if ( is_array( $style[ Style_Sections::SECTIONS_KEY ] ?? null ) ) {
			Style_Sections::map_presets(
				$style[ Style_Sections::SECTIONS_KEY ],
				fn ( array $preset, string $preset_path ) => self::map_preset( $preset, $preset_path, $map )
			);
		}

		$definition[ self::STYLE_KEY ] = $style;

		return $definition;
	}

	private static function map_preset( array $preset, string $preset_path, callable $map ): array {
		if ( ! is_array( $preset[ self::OPTIONS_KEY ] ?? null ) ) {
			return $preset;
		}

		foreach ( $preset[ self::OPTIONS_KEY ] as $option_index => &$option ) {
			if ( ! is_array( $option ) || ! is_array( $option[ self::OPTION_STYLES_KEY ] ?? null ) ) {
				continue;
			}

			$path = implode( '.', [ $preset_path, self::OPTIONS_KEY, $option_index, self::OPTION_STYLES_KEY ] );

			self::map_part_styles( $option[ self::OPTION_STYLES_KEY ], $path, $map );
		}

		unset( $option );

		return $preset;
	}

	private static function map_part_styles( array &$part_styles, string $path, callable $map ): void {
		foreach ( $part_styles as $part => &$part_style ) {
			$part_style = $map( $part_style, "{$path}.{$part}" );
		}

		unset( $part_style );
	}
}
