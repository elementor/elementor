<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Interactions_Decoder {
	public static function decode( $interactions ): ?array {
		if ( is_array( $interactions ) ) {
			return $interactions;
		}

		if ( ! is_string( $interactions ) ) {
			return null;
		}

		$decoded = json_decode( $interactions, true );

		return JSON_ERROR_NONE === json_last_error() && is_array( $decoded ) ? $decoded : null;
	}

	public static function get_items( $interactions ): array {
		$items = self::decode( $interactions )['items'] ?? [];

		if ( isset( $items['$$type'] ) && 'array' === $items['$$type'] ) {
			$items = $items['value'] ?? [];
		}

		return is_array( $items ) ? $items : [];
	}
}
