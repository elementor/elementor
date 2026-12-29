<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Utils;

use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Size_Control;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Builds a native widget's General tab fields and the settings behind them.
 */
trait Field_Utils {
	/**
	 * `$removable` is the part the field's show/hide button removes (`[ 'part' => … ]`), or `true` for the field's own part.
	 */
	private static function part_field( string $label, string $part, string $prop, $removable = false ): array {
		$field = [
			'label' => $label,
			'target' => [
				'part' => $part,
				'prop' => $prop,
			],
		];

		if ( $removable ) {
			$field['removable'] = $removable;
		}

		return $field;
	}

	private static function setting_field( string $label, string $setting ): array {
		return [
			'label' => $label,
			'target' => [ 'setting' => $setting ],
		];
	}

	/**
	 * A time setting's prop type, in seconds or milliseconds.
	 *
	 * @param int|float $default_seconds Untyped, so a zero stays an int: Size props reject `0.0`.
	 */
	private static function seconds( $default_seconds ): Size_Prop_Type {
		return Size_Prop_Type::make()
			->units( Size_Constants::time() )
			->default_unit( Size_Constants::UNIT_SECOND )
			->default( [
				'size' => $default_seconds,
				'unit' => Size_Constants::UNIT_SECOND,
			] );
	}

	private static function seconds_control( string $setting, string $label ): Size_Control {
		return Size_Control::bind_to( $setting )
			->set_label( $label )
			->set_variant( 'time' )
			->set_units( Size_Constants::time() )
			->set_default_unit( Size_Constants::UNIT_SECOND )
			->set_disable_custom( true );
	}

	private static function select( string $setting, string $label, array $labels_by_value ): Select_Control {
		$options = [];

		foreach ( $labels_by_value as $value => $option_label ) {
			$options[] = [
				'value' => $value,
				'label' => $option_label,
			];
		}

		return Select_Control::bind_to( $setting )->set_label( $label )->set_options( $options );
	}
}
