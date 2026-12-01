<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget styles each part of a copy gets, in cascade order: its default, then each active preset option that
 * styles it, in `appearance` order (the order `Widget_Style_Definitions` prints them).
 */
class Widget_Styles_Resolver {
	const SOURCE_KEY = 'source';
	const PRESET_KEY = 'preset';
	const OPTION_KEY = 'option';
	const VARIANTS_KEY = 'variants';
	const SOURCE_DEFAULT = 'default';
	const SOURCE_PRESET = 'preset';

	/**
	 * @return array<string, array<int, array{source: string, preset?: string, option?: string, variants: array}>> Part name => its layers.
	 */
	public static function resolve( array $definition, array $widget_marker ): array {
		$layers = [];

		foreach ( self::get_part_styles( $definition['style']['defaults'] ?? null ) as $part => $style ) {
			$layers[ $part ][] = [
				self::SOURCE_KEY => self::SOURCE_DEFAULT,
				self::VARIANTS_KEY => self::get_variants( $style ),
			];
		}

		$active = Preset_Values::get_active( $definition, $widget_marker );

		foreach ( Preset_Values::get_presets( $definition ) as $preset ) {
			$option = self::find_option( $preset, $active[ $preset['id'] ] ?? null );

			foreach ( self::get_part_styles( $option['styles'] ?? null ) as $part => $style ) {
				$layers[ $part ][] = [
					self::SOURCE_KEY => self::SOURCE_PRESET,
					self::PRESET_KEY => $preset['id'],
					self::OPTION_KEY => $option['id'],
					self::VARIANTS_KEY => self::get_variants( $style ),
				];
			}
		}

		return $layers;
	}

	private static function find_option( array $preset, ?string $option_id ): ?array {
		foreach ( $preset['options'] as $option ) {
			if ( $option['id'] === $option_id ) {
				return $option;
			}
		}

		return null;
	}

	private static function get_part_styles( $part_styles ): array {
		return is_array( $part_styles ) ? $part_styles : [];
	}

	private static function get_variants( $style ): array {
		$variants = is_array( $style ) ? ( $style[ self::VARIANTS_KEY ] ?? [] ) : [];

		return is_array( $variants ) ? $variants : [];
	}
}
