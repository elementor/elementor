<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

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
		$animation_value = $item['value']['animation']['value'] ?? null;

		return is_array( $animation_value ) && Code_Effect_Value::is_effect( $animation_value );
	}
}
