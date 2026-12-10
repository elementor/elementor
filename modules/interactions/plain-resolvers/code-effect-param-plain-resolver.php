<?php

namespace Elementor\Modules\Interactions\PlainResolvers;

use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Resolver_Base;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Array_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The type of a param's `value` and `default` depends on its sibling `control`, which the generic
 * union walker can't see: it would truncate float numbers and resolve colors as plain strings.
 */
class Code_Effect_Param_Plain_Resolver extends Plain_Resolver_Base {
	const NUMBER_FIELDS = [ 'min', 'max', 'step' ];

	const REQUIRED_STRING_FIELDS = [ 'key', 'label', 'control' ];

	public function resolve( $plain_value ) {
		if ( ! is_array( $plain_value ) ) {
			return null;
		}

		if ( isset( $plain_value['$$type'] ) ) {
			return $plain_value;
		}

		if ( ! $this->has_string_fields( $plain_value, self::REQUIRED_STRING_FIELDS ) ) {
			return null;
		}

		$value_type = Code_Effect_Param_Prop_Type::CONTROL_VALUE_TYPES[ $plain_value['control'] ] ?? null;

		if ( null === $value_type ) {
			return null;
		}

		$param = [
			'key' => String_Prop_Type::generate( $plain_value['key'] ),
			'label' => String_Prop_Type::generate( $plain_value['label'] ),
			'control' => String_Prop_Type::generate( $plain_value['control'] ),
		];

		$param = array_merge(
			$param,
			$this->resolve_value_fields( $plain_value, $value_type, $this->get_units( $plain_value ) ),
			$this->resolve_number_fields( $plain_value ),
			$this->resolve_options( $plain_value ),
			$this->resolve_units( $plain_value )
		);

		return Code_Effect_Param_Prop_Type::generate( $param );
	}

	private function has_string_fields( array $plain_value, array $fields ): bool {
		foreach ( $fields as $field ) {
			if ( ! isset( $plain_value[ $field ] ) || ! is_string( $plain_value[ $field ] ) ) {
				return false;
			}
		}

		return true;
	}

	private function resolve_value_fields( array $plain_value, string $value_type, array $units ): array {
		$fields = [];

		foreach ( Code_Effect_Param_Prop_Type::VALUE_FIELDS as $field ) {
			if ( ! isset( $plain_value[ $field ] ) ) {
				continue;
			}

			$fields[ $field ] = $this->resolve_typed_value( $value_type, $plain_value[ $field ], $units )
				?? $this->unsupported_value( $plain_value[ $field ] );
		}

		return $fields;
	}

	private function unsupported_value( $value ): array {
		return [
			'$$type' => gettype( $value ),
			'value' => $value,
		];
	}

	private function resolve_number_fields( array $plain_value ): array {
		$fields = [];

		foreach ( self::NUMBER_FIELDS as $field ) {
			if ( isset( $plain_value[ $field ] ) && is_numeric( $plain_value[ $field ] ) ) {
				$fields[ $field ] = Number_Prop_Type::generate( (float) $plain_value[ $field ] );
			}
		}

		return $fields;
	}

	private function resolve_options( array $plain_value ): array {
		if ( ! isset( $plain_value['options'] ) || ! is_array( $plain_value['options'] ) ) {
			return [];
		}

		$options = array_values( array_filter( $plain_value['options'], 'is_scalar' ) );

		return [
			'options' => String_Array_Prop_Type::generate(
				array_map( fn( $option ) => String_Prop_Type::generate( (string) $option ), $options )
			),
		];
	}

	private function get_units( array $plain_value ): array {
		return array_values( array_filter( $plain_value['units'] ?? [], 'is_string' ) );
	}

	private function resolve_units( array $plain_value ): array {
		$units = $this->get_units( $plain_value );

		if ( empty( $units ) ) {
			return [];
		}

		return [
			'units' => String_Array_Prop_Type::generate(
				array_map( fn( $unit ) => String_Prop_Type::generate( $unit ), $units )
			),
		];
	}

	private function size_value( $size, string $unit ): array {
		return [
			'size' => (float) $size,
			'unit' => $unit,
		];
	}

	private function resolve_size( $value, array $units ): ?array {
		if ( is_numeric( $value ) && ! empty( $units ) ) {
			return Size_Prop_Type::generate( $this->size_value( $value, $units[0] ) );
		}

		if ( is_array( $value ) && is_numeric( $value['size'] ?? null ) && is_string( $value['unit'] ?? null ) ) {
			return Size_Prop_Type::generate( $this->size_value( $value['size'], $value['unit'] ) );
		}

		return null;
	}

	private function resolve_typed_value( string $value_type, $value, array $units ): ?array {
		switch ( $value_type ) {
			case Size_Prop_Type::get_key():
				return $this->resolve_size( $value, $units );
			case Number_Prop_Type::get_key():
				return is_numeric( $value ) ? Number_Prop_Type::generate( (float) $value ) : null;
			case Color_Prop_Type::get_key():
				return is_string( $value ) ? Color_Prop_Type::generate( $value ) : null;
			case Boolean_Prop_Type::get_key():
				$boolean = filter_var( $value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE );

				return null === $boolean ? null : Boolean_Prop_Type::generate( $boolean );
			default:
				return is_scalar( $value ) ? String_Prop_Type::generate( (string) $value ) : null;
		}
	}
}
