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

			$fired_events = array_merge( $fired_events, self::get_element_fired_events( $element ) );

			if ( is_array( $element['elements'] ?? null ) ) {
				$fired_events = array_merge( $fired_events, self::collect( $element['elements'], $excluded_element_ids ) );
			}
		}

		return $fired_events;
	}

	private static function get_element_fired_events( array $element ): array {
		$items = array_filter( Interactions_Decoder::get_items( $element['interactions'] ?? [] ), 'is_array' );

		return array_filter( array_map( fn( $item ) => Event_Value::get_fired_event( $item['value'] ?? [] ), $items ) );
	}
}
