<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Validators\String_Value as StringValueValidator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Trigger_Value {
	public static function is_valid( $trigger_prop_value ) {
		return StringValueValidator::is_valid( $trigger_prop_value, Presets::storable_triggers_options() );
	}

	public static function is_valid_for_effect( array $interaction_value ): bool {
		if ( ! self::is_code_effect_only( $interaction_value['trigger'] ?? null ) ) {
			return true;
		}

		$animation_value = $interaction_value['animation']['value'] ?? null;

		return is_array( $animation_value ) && Code_Effect_Value::is_effect( $animation_value );
	}

	private static function is_code_effect_only( $trigger_prop_value ): bool {
		return in_array( $trigger_prop_value['value'] ?? null, Presets::CODE_EFFECT_ONLY_TRIGGERS, true );
	}
}
