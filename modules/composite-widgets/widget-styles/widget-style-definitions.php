<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A definition's part defaults and preset option styles as `class` styles named after the classes copies render.
 * Defaults come first, so an active option wins over them at the same specificity.
 */
class Widget_Style_Definitions {
	const STYLE_TYPE = 'class';

	public static function build( array $definition ): array {
		$widget_id = $definition['id'];
		$styles = [];

		foreach ( self::get_part_styles( $definition['style']['defaults'] ?? [] ) as $part => $style ) {
			$styles[] = self::to_style( Widget_Style_Class_Names::get_part_class_name( $widget_id, $part ), $part, $style );
		}

		foreach ( $definition['style']['appearance'] ?? [] as $preset ) {
			foreach ( $preset['options'] ?? [] as $option ) {
				foreach ( self::get_part_styles( $option['styles'] ?? [] ) as $part => $style ) {
					$class_name = Widget_Style_Class_Names::get_preset_option_class_name( $widget_id, $part, $preset['id'], $option['id'] );
					$styles[] = self::to_style( $class_name, $part, $style );
				}
			}
		}

		return $styles;
	}

	private static function get_part_styles( $part_styles ): array {
		return is_array( $part_styles ) ? $part_styles : [];
	}

	private static function to_style( string $class_name, string $part, array $style ): array {
		return [
			'id' => $class_name,
			'type' => self::STYLE_TYPE,
			'label' => $part,
			'variants' => $style['variants'] ?? [],
		];
	}
}
