<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A definition's optional `semantics` block says what the widget means, not how it looks:
 * a schema.org type, and which part prop holds each of the type's properties.
 *
 *     "semantics": {
 *         "type": "Offer",
 *         "properties": {
 *             "name":        { "part": "title", "prop": "title" },
 *             "price":       { "part": "price", "prop": "paragraph", "parse": "price" },
 *             "description": { "repeater": "features", "part": "feature_text", "prop": "paragraph" }
 *         }
 *     }
 *
 * One mapping feeds every agent-facing output of an instance: JSON-LD on the page, and the
 * structured data of the MCP preview.
 */
class Semantics {
	const KEY = 'semantics';
	const TYPE_KEY = 'type';
	const PROPERTIES_KEY = 'properties';
	const PART_KEY = 'part';
	const PROP_KEY = 'prop';
	const REPEATER_KEY = 'repeater';
	const PARSE_KEY = 'parse';
	const PARSE_PRICE = 'price';
	const PARSERS = [ self::PARSE_PRICE ];

	/**
	 * Compiled repeater mappings carry the repeater's container and item parts, so an instance can be read
	 * without the definition's `general`.
	 */
	const CONTAINER_KEY = 'container';
	const ITEM_KEY = 'item';

	const TYPE_PATTERN = '/^[A-Z][A-Za-z0-9]*$/';
	const PROPERTY_PATTERN = '/^[a-z][A-Za-z0-9]*$/';

	const SCHEMA_CONTEXT = 'https://schema.org';

	public static function has( array $definition ): bool {
		return is_array( $definition[ self::KEY ] ?? null ) && ! empty( $definition[ self::KEY ][ self::PROPERTIES_KEY ] );
	}

	/**
	 * The `semantics` block as instances are read: repeater mappings get their container and item part names.
	 * Null when the definition has none.
	 */
	public static function compile( array $definition ): ?array {
		if ( ! self::has( $definition ) ) {
			return null;
		}

		$semantics = $definition[ self::KEY ];

		foreach ( $semantics[ self::PROPERTIES_KEY ] as $property => $mapping ) {
			if ( ! isset( $mapping[ self::REPEATER_KEY ] ) ) {
				continue;
			}

			$entry = Repeaters::find_entry( $definition, $mapping[ self::REPEATER_KEY ] );

			if ( null === $entry ) {
				unset( $semantics[ self::PROPERTIES_KEY ][ $property ] );
				continue;
			}

			$semantics[ self::PROPERTIES_KEY ][ $property ][ self::CONTAINER_KEY ] = $entry[ Repeaters::CONTAINER_KEY ];
			$semantics[ self::PROPERTIES_KEY ][ $property ][ self::ITEM_KEY ] = $entry[ Repeaters::ITEM_KEY ];
		}

		return $semantics;
	}
}
