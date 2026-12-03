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
