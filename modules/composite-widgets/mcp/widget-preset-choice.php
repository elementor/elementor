<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `element_config.<id>.presets` (preset id => option id) on an `<e-widget>`: stored on the root's
 * `widget.values.presets`, where a preset left out or given an unknown option keeps its default.
 */
class Widget_Preset_Choice {
	const PRESETS_KEY = 'presets';
	const PRESET_NOT_FOUND_WARNING = 'widget_preset_not_found';
	const OPTION_NOT_FOUND_WARNING = 'widget_preset_option_not_found';

	/**
	 * @param array        $instance   The widget root, as `Widget_Instance_Factory::create()` returns it.
	 * @param string       $config_id
	 * @param array        $config     The widget's `element_config` entry.
	 * @param array        $definition
	 * @param string[]     $errors
	 * @param Warnings_Bag $warnings
	 */
	public static function apply( array &$instance, string $config_id, array $config, array $definition, array &$errors, Warnings_Bag $warnings ): void {
		if ( ! array_key_exists( self::PRESETS_KEY, $config ) ) {
			return;
		}

		$requested = $config[ self::PRESETS_KEY ];

		if ( ! is_array( $requested ) ) {
			/* translators: 1: configuration-id, 2: element_config key */
			$errors[] = sprintf( __( '[%1$s] "%2$s" must map a preset id to an option id, e.g. { "button_style": "outline" }.', 'elementor' ), $config_id, self::PRESETS_KEY );
			return;
		}

		$presets = array_column( Preset_Values::get_presets( $definition ), null, 'id' );

		foreach ( $requested as $preset_id => $option_id ) {
			$preset = $presets[ (string) $preset_id ] ?? null;

			if ( ! $preset ) {
				self::warn_unknown_preset( (string) $preset_id, array_keys( $presets ), $config_id, $warnings );
				continue;
			}

			if ( ! in_array( $option_id, array_column( $preset['options'], 'id' ), true ) ) {
				self::warn_unknown_option( $preset, $option_id, $config_id, $warnings );
			}
		}

		$active = Preset_Values::get_active( $definition, [ Preset_Values::VALUES_KEY => [ Preset_Values::PRESETS_KEY => $requested ] ] );

		if ( ! empty( $active ) ) {
			$instance[ Widget_Markers::WIDGET_KEY ][ Preset_Values::VALUES_KEY ][ Preset_Values::PRESETS_KEY ] = $active;
		}
	}

	/**
	 * @param string       $preset_id
	 * @param string[]     $preset_ids
	 * @param string       $config_id
	 * @param Warnings_Bag $warnings
	 */
	private static function warn_unknown_preset( string $preset_id, array $preset_ids, string $config_id, Warnings_Bag $warnings ): void {
		$warnings->add(
			self::PRESET_NOT_FOUND_WARNING,
			sprintf(
				/* translators: 1: preset id, 2: list of preset ids */
				__( 'Preset "%1$s" doesn\'t exist on this widget, so it was ignored. Its presets: %2$s.', 'elementor' ),
				$preset_id,
				self::format_ids( $preset_ids )
			),
			$config_id
		);
	}

	/**
	 * @param array        $preset
	 * @param mixed        $option_id
	 * @param string       $config_id
	 * @param Warnings_Bag $warnings
	 */
	private static function warn_unknown_option( array $preset, $option_id, string $config_id, Warnings_Bag $warnings ): void {
		$warnings->add(
			self::OPTION_NOT_FOUND_WARNING,
			sprintf(
				/* translators: 1: option id as given, 2: preset id, 3: the preset's default option id, 4: list of option ids */
				__( 'Option %1$s doesn\'t exist in preset "%2$s", so the copy uses its default "%3$s". Its options: %4$s.', 'elementor' ),
				wp_json_encode( $option_id ),
				$preset['id'],
				$preset['default'],
				self::format_ids( array_column( $preset['options'], 'id' ) )
			),
			$config_id
		);
	}

	private static function format_ids( array $ids ): string {
		return empty( $ids ) ? __( 'none', 'elementor' ) : implode( ', ', $ids );
	}
}
