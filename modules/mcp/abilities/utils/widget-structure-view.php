<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Styles\Local_Style_Serializer;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Styles_Resolver;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The atomic widget markers in the page structure: `widget` on an instance root (with its preset choice), `part` and
 * `slot` on its atoms, `repeater` on the root of each repeater item, and each part's `widget_styles`.
 */
class Widget_Structure_View {

	const UNAVAILABLE_KEY = 'unavailable';
	const UNAVAILABLE_PRO_REQUIRED = 'pro_required';
	const REPEATER_KEY = 'repeater';
	const WIDGET_STYLES_KEY = 'widget_styles';

	/**
	 * @param array                                $skeleton
	 * @param array                                $node
	 * @param array<string, string>                $repeater_item_ids         Repeater item element id => its repeater id.
	 * @param array<string, array<string, string>> $active_presets_by_root_id Widget root element id => preset id => option id.
	 */
	public static function add_markers( array $skeleton, array $node, array $repeater_item_ids = [], array $active_presets_by_root_id = [] ): array {
		$widget = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( ! empty( $widget ) ) {
			$skeleton[ Widget_Markers::WIDGET_KEY ] = self::build_widget( $widget, $active_presets_by_root_id[ $node['id'] ?? '' ] ?? null );
		}

		if ( is_string( $node[ Widget_Markers::PART_KEY ] ?? null ) ) {
			$skeleton[ Widget_Markers::PART_KEY ] = $node[ Widget_Markers::PART_KEY ];
		}

		if ( ! empty( $node[ Widget_Markers::SLOT_KEY ] ) ) {
			$skeleton[ Widget_Markers::SLOT_KEY ] = true;
		}

		if ( isset( $repeater_item_ids[ $node['id'] ?? '' ] ) ) {
			$skeleton[ self::REPEATER_KEY ] = $repeater_item_ids[ $node['id'] ];
		}

		return $skeleton;
	}

	/**
	 * A part's widget styles layer, in cascade order: its default, then each active preset option that styles it.
	 *
	 * @param array $skeleton
	 * @param array $layers   As `Widget_Styles_Resolver::resolve()` returns them for the part.
	 */
	public static function add_widget_styles( array $skeleton, array $layers ): array {
		$widget_styles = [];

		foreach ( $layers as $layer ) {
			$css = Local_Style_Serializer::variants_to_css( $layer[ Widget_Styles_Resolver::VARIANTS_KEY ] );

			if ( '' === $css ) {
				continue;
			}

			$widget_styles[] = array_diff_key( $layer, [ Widget_Styles_Resolver::VARIANTS_KEY => true ] ) + [ 'css' => $css ];
		}

		if ( ! empty( $widget_styles ) ) {
			$skeleton[ self::WIDGET_STYLES_KEY ] = $widget_styles;
		}

		return $skeleton;
	}

	/**
	 * Without a registered definition there is no fallback to apply, so the stored choice is shown as it is.
	 */
	private static function build_widget( array $widget, ?array $active_presets ): array {
		$view = [
			'id' => $widget['id'],
			'version' => $widget['version'],
		];

		$stored_presets = $widget[ Preset_Values::VALUES_KEY ][ Preset_Values::PRESETS_KEY ] ?? null;
		$presets = $active_presets ?? ( is_array( $stored_presets ) ? $stored_presets : [] );

		if ( ! empty( $presets ) ) {
			$view[ Preset_Values::VALUES_KEY ] = [ Preset_Values::PRESETS_KEY => $presets ];
		}

		return $view;
	}

	/**
	 * Only the root, flagged: the copy is hidden on the page, so its children and content aren't returned.
	 */
	public static function build_unavailable_site_widget( array $skeleton, array $node ): array {
		unset( $skeleton['elements'] );

		$skeleton[ Widget_Markers::WIDGET_KEY ] = [
			'id' => Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] )['id'],
			self::UNAVAILABLE_KEY => self::UNAVAILABLE_PRO_REQUIRED,
		];

		return $skeleton;
	}
}
