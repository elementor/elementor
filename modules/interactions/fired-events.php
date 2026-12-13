<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Validators\Event_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Fired_Events {
	public static function collect( array $elements, array $excluded_element_ids = [] ): array {
		return self::collect_by( $elements, $excluded_element_ids, [ Event_Value::class, 'get_fired_event' ] );
	}

	public static function collect_listened( array $elements, array $excluded_element_ids = [] ): array {
		return self::collect_by( $elements, $excluded_element_ids, [ Event_Value::class, 'get_listened_event' ] );
	}

	public static function collect_by_interaction_id( array $elements ): array {
		$events = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			foreach ( array_filter( Interactions_Decoder::get_items( $element['interactions'] ?? [] ), 'is_array' ) as $item ) {
				$interaction_id = $item['value']['interaction_id']['value'] ?? null;
				$event = Event_Value::get_fired_event( $item['value'] ?? [] );

				if ( is_string( $interaction_id ) && null !== $event ) {
					$events[ $interaction_id ] = $event;
				}
			}

			if ( is_array( $element['elements'] ?? null ) ) {
				$events = array_merge( $events, self::collect_by_interaction_id( $element['elements'] ) );
			}
		}

		return $events;
	}

	public static function element_ids( array $element ): array {
		$ids = isset( $element['id'] ) ? [ $element['id'] ] : [];

		foreach ( array_filter( $element['elements'] ?? [], 'is_array' ) as $child ) {
			$ids = array_merge( $ids, self::element_ids( $child ) );
		}

		return $ids;
	}

	private static function collect_by( array $elements, array $excluded_element_ids, callable $read_event ): array {
		$events = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( ! in_array( $element['id'] ?? null, $excluded_element_ids, true ) ) {
				$events = array_merge( $events, self::get_element_events( $element, $read_event ) );
			}

			if ( is_array( $element['elements'] ?? null ) ) {
				$events = array_merge( $events, self::collect_by( $element['elements'], $excluded_element_ids, $read_event ) );
			}
		}

		return $events;
	}

	private static function get_element_events( array $element, callable $read_event ): array {
		$items = array_filter( Interactions_Decoder::get_items( $element['interactions'] ?? [] ), 'is_array' );

		return array_filter( array_map( fn( $item ) => $read_event( $item['value'] ?? [] ), $items ) );
	}
}
