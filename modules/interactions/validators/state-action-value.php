<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\Interactions\Validators\String_Value as StringValueValidator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class State_Action_Value {
	const ACTIONS = [ 'declare', 'set', 'toggle', 'step', 'bind', 'pick', 'compute', 'compare', 'reset', 'show_if', 'fill' ];
	const KEY_PATTERN = '/^[a-z][a-z0-9_-]{0,31}$/i';
	const ACTIONS_REQUIRING_VALUE = [ 'declare', 'set', 'step', 'pick', 'compute', 'compare', 'show_if', 'fill' ];

	public static function is_valid( $prop ) {
		if ( ! is_array( $prop ) || 'state-action' !== ( $prop['$$type'] ?? null ) || ! is_array( $prop['value'] ?? null ) ) {
			return false;
		}

		$value = $prop['value'];

		if ( ! self::is_valid_string( $value, 'action', self::ACTIONS ) || ! self::is_valid_key( $value ) ) {
			return false;
		}

		if ( ! self::has_valid_optional_params( $value ) ) {
			return false;
		}

		if ( ! in_array( $value['action']['value'], self::ACTIONS_REQUIRING_VALUE, true ) ) {
			return ! isset( $value['value'] ) || self::is_valid_string( $value, 'value' );
		}

		return self::is_valid_string( $value, 'value' );
	}

	private static function has_valid_optional_params( $value ) {
		foreach ( [ 'min', 'max' ] as $bound ) {
			if ( isset( $value[ $bound ] ) && ( ! self::is_valid_string( $value, $bound ) || ! is_numeric( $value[ $bound ]['value'] ) ) ) {
				return false;
			}
		}

		return ! isset( $value['state'] ) || ( self::is_valid_string( $value, 'state' ) && Style_States::is_class_state( $value['state']['value'] ) );
	}

	private static function is_valid_key( $value ) {
		return self::is_valid_string( $value, 'key' ) && 1 === preg_match( self::KEY_PATTERN, $value['key']['value'] );
	}

	private static function is_valid_string( $data, $key, $allowed_values = null ) {
		return isset( $data[ $key ] ) && StringValueValidator::is_valid( $data[ $key ], $allowed_values );
	}
}
