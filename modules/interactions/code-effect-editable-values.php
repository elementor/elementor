<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Editable_Values {
	public static function merge( array $stored_code_effect, $incoming_code_effect ): array {
		$selected = $incoming_code_effect['value']['selected'] ?? null;

		if ( null !== $selected ) {
			$stored_code_effect['value']['selected'] = $selected;
		}

		foreach ( $stored_code_effect['value']['options']['value'] ?? [] as $option_index => $option ) {
			$incoming_params = $incoming_code_effect['value']['options']['value'][ $option_index ]['value']['params']['value'] ?? [];
			$incoming_values = self::values_by_key( $incoming_params );

			foreach ( $option['value']['params']['value'] ?? [] as $param_index => $param ) {
				$key = $param['value']['key']['value'] ?? null;

				if ( is_string( $key ) && isset( $incoming_values[ $key ] ) ) {
					$stored_code_effect['value']['options']['value'][ $option_index ]['value']['params']['value'][ $param_index ]['value']['value'] = $incoming_values[ $key ];
				}
			}
		}

		return $stored_code_effect;
	}

	public static function has_same_definition( array $stored_code_effect, $incoming_code_effect ): bool {
		return self::definition( $stored_code_effect ) === self::definition( $incoming_code_effect );
	}

	private static function definition( $code_effect ): array {
		if ( ! is_array( $code_effect ) || ! is_array( $code_effect['value'] ?? null ) ) {
			return [];
		}

		unset( $code_effect['value']['selected'] );

		$options = $code_effect['value']['options']['value'] ?? null;

		if ( is_array( $options ) ) {
			$code_effect['value']['options']['value'] = array_map( [ self::class, 'option_definition' ], $options );
		}

		return self::sort_recursively( $code_effect );
	}

	private static function option_definition( $option ) {
		$option = self::with_code_hash( $option );
		$params = $option['value']['params']['value'] ?? null;

		if ( ! is_array( $params ) ) {
			return $option;
		}

		foreach ( $params as $index => $param ) {
			if ( is_array( $param['value'] ?? null ) ) {
				unset( $params[ $index ]['value']['value'] );
			}
		}

		$option['value']['params']['value'] = $params;

		return $option;
	}

	private static function with_code_hash( $option ) {
		if ( ! is_array( $option['value'] ?? null ) ) {
			return $option;
		}

		$code_hash = Code_Effect_Code_Refs::get_option_hash( $option );

		unset( $option['value']['code'] );
		$option['value']['code_hash'] = $code_hash;

		return $option;
	}

	/**
	 * The editor sends `24.0` back as `24`, so numbers are compared as floats.
	 */
	private static function sort_recursively( array $value ): array {
		foreach ( $value as $key => $item ) {
			if ( is_array( $item ) ) {
				$value[ $key ] = self::sort_recursively( $item );
			} elseif ( is_int( $item ) ) {
				$value[ $key ] = (float) $item;
			}
		}

		ksort( $value );

		return $value;
	}

	private static function values_by_key( $params ): array {
		if ( ! is_array( $params ) ) {
			return [];
		}

		$values = [];

		foreach ( $params as $param ) {
			$key = $param['value']['key']['value'] ?? null;

			if ( is_string( $key ) && isset( $param['value']['value'] ) ) {
				$values[ $key ] = $param['value']['value'];
			}
		}

		return $values;
	}
}
