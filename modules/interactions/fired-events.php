<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Validators\Event_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Fired_Events {
	public static function collect( array $elements, array $excluded_element_ids = [] ): array {
		$fired_events = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) || in_array( $element['id'] ?? null, $excluded_element_ids, true ) ) {
				continue;
			}

			foreach ( self::get_items( $element['interactions'] ?? [] ) as $item ) {
				$fired_event = Event_Value::get_fired_event( $item['value'] ?? [] );

				if ( null !== $fired_event ) {
					$fired_events[] = $fired_event;
				}
			}

			if ( is_array( $element['elements'] ?? null ) ) {
				$fired_events = array_merge( $fired_events, self::collect( $element['elements'], $excluded_element_ids ) );
			}
		}

		return $fired_events;
	}

	private static function get_items( $interactions ): array {
		$decoded = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;
		$items = is_array( $decoded ) ? ( $decoded['items'] ?? [] ) : [];

		if ( isset( $items['$$type'] ) && 'array' === $items['$$type'] ) {
			$items = $items['value'] ?? [];
		}

		return array_filter( is_array( $items ) ? $items : [], 'is_array' );
	}
}
