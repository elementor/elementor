<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Validators\String_Value as StringValueValidator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Event_Value {
	const FIRES_EVENT_KEY = 'fires_event';
	const EVENT_KEY = 'event';

	public static function is_valid( array $interaction_value ): bool {
		$animation_value = $interaction_value['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) ) {
			return true;
		}

		return self::is_valid_fires_event( $animation_value )
			&& self::is_valid_listener( $interaction_value, $animation_value );
	}

	public static function has_event( array $interaction_value ): bool {
		if ( Presets::EVENT_TRIGGER === ( $interaction_value['trigger']['value'] ?? null ) ) {
			return true;
		}

		$animation_value = $interaction_value['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) ) {
			return false;
		}

		return isset( $animation_value[ self::FIRES_EVENT_KEY ] )
			|| isset( $animation_value[ self::EVENT_KEY ] );
	}

	public static function get_fired_event( array $interaction_value ): ?string {
		return self::get_name( $interaction_value['animation']['value'] ?? null, self::FIRES_EVENT_KEY );
	}

	public static function get_listened_event( array $interaction_value ): ?string {
		return self::get_name( $interaction_value['animation']['value'] ?? null, self::EVENT_KEY );
	}

	private static function is_valid_fires_event( array $animation_value ): bool {
		if ( ! isset( $animation_value[ self::FIRES_EVENT_KEY ] ) ) {
			return true;
		}

		return Code_Effect_Value::is_effect( $animation_value )
			&& self::is_valid_name( $animation_value[ self::FIRES_EVENT_KEY ] );
	}

	private static function is_valid_listener( array $interaction_value, array $animation_value ): bool {
		$is_event_trigger = Presets::EVENT_TRIGGER === ( $interaction_value['trigger']['value'] ?? null );

		if ( ! $is_event_trigger ) {
			return ! isset( $animation_value[ self::EVENT_KEY ] );
		}

		return self::is_valid_name( $animation_value[ self::EVENT_KEY ] ?? null );
	}

	private static function is_valid_name( $prop_value ): bool {
		return StringValueValidator::is_valid( $prop_value )
			&& 1 === preg_match( Presets::EVENT_NAME_PATTERN, $prop_value['value'] );
	}

	private static function get_name( $animation_value, string $key ): ?string {
		$prop_value = is_array( $animation_value ) ? ( $animation_value[ $key ] ?? null ) : null;

		return self::is_valid_name( $prop_value ) ? $prop_value['value'] : null;
	}
}
