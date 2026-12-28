<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;
use Elementor\Modules\Interactions\Validators\Event_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Untrusted_Code_Effects {
	public static function remove( array $items, int $post_id ): array {
		if ( Custom_Attributes_Trust::is_post_trusted( $post_id ) ) {
			return $items;
		}

		return array_values( array_filter( $items, fn( $item ) => ! self::is_code_effect_item( $item ) ) );
	}

	private static function is_code_effect_item( $item ): bool {
		$interaction_value = $item['value'] ?? null;

		if ( ! is_array( $interaction_value ) ) {
			return false;
		}

		return Event_Value::has_event( $interaction_value ) || self::has_code_effect( $interaction_value );
	}

	private static function has_code_effect( array $interaction_value ): bool {
		$animation_value = $interaction_value['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) ) {
			return false;
		}

		return Code_Effect_Value::is_effect( $animation_value )
			|| isset( $animation_value[ Code_Effect_Prop_Type::ANIMATION_KEY ] );
	}
}
