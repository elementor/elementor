<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Finds every widget instance in a document's elements whose definition has semantics, and reads its record.
 */
class Semantic_Records {
	/**
	 * @param array                $elements           A document's elements data.
	 * @param array<string, array> $semantics_by_widget Widget id => compiled semantics.
	 *
	 * @return array<int, array{element_id: string, widget_id: string, record: array}>
	 */
	public static function collect( array $elements, array $semantics_by_widget ): array {
		$records = [];

		self::walk( $elements, $semantics_by_widget, $records );

		return $records;
	}

	/**
	 * The records as one schema.org JSON-LD document, or null when there are none.
	 */
	public static function to_json_ld( array $records ): ?array {
		if ( empty( $records ) ) {
			return null;
		}

		return [
			'@context' => Semantics::SCHEMA_CONTEXT,
			'@graph' => array_values( array_map( fn ( array $entry ) => $entry['record'], $records ) ),
		];
	}

	private static function walk( array $elements, array $semantics_by_widget, array &$records ): void {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$widget_id = $element[ Widget_Markers::WIDGET_KEY ]['id'] ?? null;

			if ( is_string( $widget_id ) && isset( $semantics_by_widget[ $widget_id ] ) ) {
				$record = Semantic_Record_Extractor::extract( $element, $semantics_by_widget[ $widget_id ] );

				if ( null !== $record ) {
					$records[] = [
						'element_id' => (string) ( $element['id'] ?? '' ),
						'widget_id' => $widget_id,
						'record' => $record,
					];
				}
			}

			// Slots inside a widget can hold other widgets, so the walk goes on below a root too.
			if ( is_array( $element['elements'] ?? null ) ) {
				self::walk( $element['elements'], $semantics_by_widget, $records );
			}
		}
	}
}
