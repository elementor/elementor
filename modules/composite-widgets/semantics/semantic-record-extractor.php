<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Turns one widget instance into a schema.org record, from the instance's own saved data and the
 * compiled `semantics` of its definition (`Semantics::compile()`). The same record is printed as
 * JSON-LD on the page and returned as structured data by the MCP preview.
 */
class Semantic_Record_Extractor {
	/**
	 * @param array $instance_root The instance's root element, as saved.
	 * @param array $semantics     Compiled semantics.
	 *
	 * @return array|null The record, or null when no mapped property has a value.
	 */
	public static function extract( array $instance_root, array $semantics ): ?array {
		$record = [];

		foreach ( $semantics[ Semantics::PROPERTIES_KEY ] ?? [] as $property => $mapping ) {
			$values = isset( $mapping[ Semantics::REPEATER_KEY ] )
				? self::read_repeated( $instance_root, $mapping )
				: self::read_single( $instance_root, $mapping );

			if ( empty( $values ) ) {
				continue;
			}

			if ( Semantics::PARSE_PRICE === ( $mapping[ Semantics::PARSE_KEY ] ?? null ) ) {
				$record = array_merge( $record, self::parse_price( $values[0], $property ) );
				continue;
			}

			$record[ $property ] = isset( $mapping[ Semantics::REPEATER_KEY ] ) ? $values : $values[0];
		}

		if ( empty( $record ) ) {
			return null;
		}

		return array_merge(
			[ '@type' => $semantics[ Semantics::TYPE_KEY ] ],
			$record
		);
	}

	/**
	 * A price that can't be parsed is left out rather than published as text: a wrong price is worse than none.
	 */
	private static function parse_price( string $text, string $property ): array {
		$parsed = Price_Parser::parse( $text );

		if ( null === $parsed ) {
			return [];
		}

		$result = [ $property => $parsed['price'] ];

		if ( isset( $parsed['priceCurrency'] ) ) {
			$result['priceCurrency'] = $parsed['priceCurrency'];
		}

		return $result;
	}

	/**
	 * @return string[]
	 */
	private static function read_single( array $root, array $mapping ): array {
		$element = self::find_part( $root, $mapping[ Semantics::PART_KEY ] );
		$value = null === $element ? null : self::read_prop( $element, $mapping[ Semantics::PROP_KEY ] );

		return null === $value ? [] : [ $value ];
	}

	/**
	 * One value per item of the repeater, in item order. Items whose part is empty or removed are skipped.
	 *
	 * @return string[]
	 */
	private static function read_repeated( array $root, array $mapping ): array {
		$container = self::find_part( $root, $mapping[ Semantics::CONTAINER_KEY ] ?? '' );

		if ( null === $container ) {
			return [];
		}

		$values = [];

		foreach ( $container['elements'] ?? [] as $item ) {
			if ( ! is_array( $item ) || ( $item[ Widget_Markers::PART_KEY ] ?? null ) !== ( $mapping[ Semantics::ITEM_KEY ] ?? null ) ) {
				continue;
			}

			$element = self::find_part( $item, $mapping[ Semantics::PART_KEY ] );
			$value = null === $element ? null : self::read_prop( $element, $mapping[ Semantics::PROP_KEY ] );

			if ( null !== $value ) {
				$values[] = $value;
			}
		}

		return $values;
	}

	private static function read_prop( array $element, string $prop ): ?string {
		$settings = is_array( $element['settings'] ?? null ) ? $element['settings'] : [];

		return Prop_Value_Reader::read( $settings[ $prop ] ?? null );
	}

	private static function find_part( array $root, string $part ): ?array {
		$found = null;

		Template_Parts::walk( $root, function ( array &$element, string $element_part ) use ( $part, &$found ) {
			if ( null === $found && $element_part === $part ) {
				$found = $element;
			}
		} );

		return $found;
	}
}
