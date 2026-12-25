<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A definition's part defaults and preset option styles as `class` styles named after the classes copies render.
 * Defaults come first, so an active option wins over them at the same specificity. The editor's widget styles
 * provider gets this list as is.
 */
class Widget_Style_Definitions {
	const STYLE_TYPE = 'class';
	const LABEL_SEPARATOR = ' · ';

	public static function build( array $definition ): array {
		$map = Widget_Style_Class_Map::build( $definition );
		$title = $definition['title'] ?? $definition['id'];
		$styles = [];

		foreach ( $map[ Widget_Style_Class_Map::DEFAULTS_KEY ] as $part => $class_name ) {
			$styles[] = self::to_style( $class_name, $title, $definition['style']['defaults'][ $part ] );
		}

		foreach ( Style_Sections::get_presets( $definition ) as $preset ) {
			foreach ( $preset['options'] as $option ) {
				$label = $title . self::LABEL_SEPARATOR . ( $option['label'] ?? $option['id'] );

				foreach ( $map[ Widget_Style_Class_Map::PRESETS_KEY ][ $preset['id'] ][ $option['id'] ] ?? [] as $part => $class_name ) {
					$styles[] = self::to_style( $class_name, $label, $option['styles'][ $part ] );
				}
			}
		}

		return $styles;
	}

	private static function to_style( string $class_name, string $label, array $style ): array {
		return [
			'id' => $class_name,
			'type' => self::STYLE_TYPE,
			'label' => $label,
			'variants' => $style['variants'] ?? [],
		];
	}
}
