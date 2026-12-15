<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Widget ids have no `_`, and part, preset and option ids have no `-`, so the separators keep every
 * (widget, part, preset, option) name unique. The editor gets the names through `Widget_Style_Class_Map`.
 */
class Widget_Style_Class_Names {
	const CLASS_PREFIX = 'e-w-';
	const WIDGET_ID_SEPARATOR = '/';
	const SLUG_SEPARATOR = '_';
	const PART_SEPARATOR = '__';
	const MODIFIER_SEPARATOR = '--';

	public static function get_part_class_name( string $widget_id, string $part ): string {
		return self::CLASS_PREFIX . self::get_widget_slug( $widget_id ) . self::PART_SEPARATOR . $part;
	}

	public static function get_preset_option_class_name( string $widget_id, string $part, string $preset_id, string $option_id ): string {
		return implode( self::MODIFIER_SEPARATOR, [
			self::get_part_class_name( $widget_id, $part ),
			$preset_id,
			$option_id,
		] );
	}

	public static function get_widget_slug( string $widget_id ): string {
		return str_replace( self::WIDGET_ID_SEPARATOR, self::SLUG_SEPARATOR, $widget_id );
	}
}
