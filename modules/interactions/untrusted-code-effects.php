<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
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
		if ( Presets::EVENT_TRIGGER === ( $item['value']['trigger']['value'] ?? null ) ) {
			return true;
		}

		$animation_value = $item['value']['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) ) {
			return false;
		}

		return Code_Effect_Value::is_effect( $animation_value )
			|| isset( $animation_value[ Event_Value::FIRES_EVENT_KEY ] )
			|| isset( $animation_value[ Event_Value::EVENT_KEY ] );
	}
}
