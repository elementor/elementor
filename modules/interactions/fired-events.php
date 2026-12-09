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
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( in_array( $element['id'] ?? null, $excluded_element_ids, true ) ) {
				continue;
			}

			foreach ( Validation::decode_interactions( $element['interactions'] ?? [] ) as $item ) {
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
}
