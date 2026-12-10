<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Array_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Param_Prop_Type extends Object_Prop_Type {
	const KEY_PATTERN = '/^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/D';

	const CONTROL_VALUE_TYPES = [
		'number' => 'number',
		'size' => 'size',
		'text' => 'string',
		'select' => 'string',
		'color' => 'color',
		'switch' => 'boolean',
	];

	const NUMERIC_CONTROLS = [ 'number', 'size' ];

	const VALUE_FIELDS = [ 'value', 'default' ];

	const MAX_LABEL_LENGTH = 60;
	const MAX_TEXT_LENGTH = 200;
	const MAX_SELECT_OPTIONS = 20;

	public static function get_key(): string {
		return 'code-effect-param';
	}

	public static function controls(): array {
		return array_keys( self::CONTROL_VALUE_TYPES );
	}

	protected function define_shape(): array {
		return [
			'key' => String_Prop_Type::make()
				->regex( self::KEY_PATTERN )
				->required()
				->description( 'Identifier read by the code as params.<key>' ),
			'label' => String_Prop_Type::make()
				->regex( sprintf( '/\A[^\r\n]{1,%d}\z/u', self::MAX_LABEL_LENGTH ) )
				->required()
				->description( 'Field label shown in the Interactions tab' ),
			'control' => String_Prop_Type::make()
				->enum( self::controls() )
				->required()
				->description( 'Field control. number holds unitless numbers, size holds a number with a unit and must be used for any value measured in a unit such as ms, s, px, % or deg, text and select hold strings, color holds a color, switch holds a boolean' ),
			'value' => $this->make_value_prop_type()->description( 'Current value passed to the code' ),
			'default' => $this->make_value_prop_type()->description( 'Value restored when the user resets the field' ),
			'min' => Number_Prop_Type::make()->float()->description( 'Minimum for number and size controls' ),
			'max' => Number_Prop_Type::make()->float()->description( 'Maximum for number and size controls' ),
			'step' => Number_Prop_Type::make()->float()->description( 'Step for number and size controls' ),
			'units' => String_Array_Prop_Type::make()->description( 'Units the user can pick for size controls, for example ms, s, px or deg. Required for size controls. The first one is used when value is a plain number' ),
			'options' => String_Array_Prop_Type::make()->description( 'Allowed values for select controls' ),
		];
	}

	private function make_value_prop_type(): Union_Prop_Type {
		return Union_Prop_Type::make()
			->add_prop_type( Number_Prop_Type::make()->float() )
			->add_prop_type( Size_Prop_Type::make() )
			->add_prop_type( String_Prop_Type::make() )
			->add_prop_type( Color_Prop_Type::make() )
			->add_prop_type( Boolean_Prop_Type::make() );
	}

	protected function validate_value( $value ): bool {
		if ( ! parent::validate_value( $value ) ) {
			return false;
		}

		$control = $value['control']['value'];

		return $this->has_valid_numeric_constraints( $value, $control )
			&& $this->has_valid_select_options( $value )
			&& $this->has_valid_units( $value )
			&& $this->has_valid_field_values( $value, $control );
	}

	private function has_valid_numeric_constraints( array $value, string $control ): bool {
		if ( ! in_array( $control, self::NUMERIC_CONTROLS, true ) ) {
			return true;
		}

		$min = $this->get_number( $value, 'min' );
		$max = $this->get_number( $value, 'max' );
		$step = $this->get_number( $value, 'step' );

		return ( null === $min || null === $max || $min <= $max ) && ( null === $step || $step > 0 );
	}

	private function has_valid_select_options( array $value ): bool {
		$options = $value['options']['value'] ?? [];

		if ( count( $options ) > self::MAX_SELECT_OPTIONS ) {
			return false;
		}

		foreach ( $options as $option ) {
			if ( ! $this->is_within_text_length( $option['value'] ?? '' ) ) {
				return false;
			}
		}

		return true;
	}

	private function has_valid_units( array $value ): bool {
		return empty( array_diff( $this->get_units( $value ), Size_Constants::all_supported_units() ) );
	}

	private function has_valid_field_values( array $value, string $control ): bool {
		$expected_type = self::CONTROL_VALUE_TYPES[ $control ];

		foreach ( self::VALUE_FIELDS as $field ) {
			if ( isset( $value[ $field ] ) && ! $this->is_valid_field_value( $value, $field, $control, $expected_type ) ) {
				return false;
			}
		}

		return true;
	}

	private function is_valid_field_value( array $value, string $field, string $control, string $expected_type ): bool {
		$field_value = $value[ $field ];

		if ( $expected_type !== $field_value['$$type'] ) {
			return false;
		}

		if ( 'number' === $expected_type ) {
			return $this->is_within_range( $value, (float) $field_value['value'] );
		}

		if ( 'size' === $expected_type ) {
			return $this->is_valid_size( $value, $field_value['value'] );
		}

		if ( 'string' === $expected_type && ! $this->is_within_text_length( $field_value['value'] ) ) {
			return false;
		}

		return 'select' !== $control || $this->is_allowed_option( $value, $field_value['value'] );
	}

	private function is_valid_size( array $value, array $size ): bool {
		$units = $this->get_units( $value );

		return is_numeric( $size['size'] ?? null )
			&& $this->is_within_range( $value, (float) $size['size'] )
			&& ( empty( $units ) || in_array( $size['unit'] ?? null, $units, true ) );
	}

	private function get_units( array $value ): array {
		return array_map(
			fn( $unit ) => $unit['value'] ?? null,
			$value['units']['value'] ?? []
		);
	}

	private function is_within_range( array $value, float $number ): bool {
		$min = $this->get_number( $value, 'min' );
		$max = $this->get_number( $value, 'max' );

		return ( null === $min || $number >= $min ) && ( null === $max || $number <= $max );
	}

	private function is_allowed_option( array $value, string $option ): bool {
		$options = array_map(
			fn( $item ) => $item['value'] ?? null,
			$value['options']['value'] ?? []
		);

		return in_array( $option, $options, true );
	}

	private function is_within_text_length( string $text ): bool {
		return mb_strlen( $text, 'UTF-8' ) <= self::MAX_TEXT_LENGTH;
	}

	private function get_number( array $value, string $field ): ?float {
		return isset( $value[ $field ] ) ? (float) $value[ $field ]['value'] : null;
	}
}
