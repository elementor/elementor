<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The repeater entries of a definition's `general`: each one repeats its `item` part inside its `container` part.
 */
class Repeaters {
	const REPEATER_KEY = 'repeater';
	const CONTAINER_KEY = 'container';
	const ITEM_KEY = 'item';
	const PROTOTYPE_KEY = 'prototype';
	const MIN_KEY = 'min';
	const MAX_KEY = 'max';
	const FOLLOWS_KEY = 'follows';

	/**
	 * @return array<int|string, array> `general` index => repeater entry.
	 */
	public static function get_entries( array $definition ): array {
		$general = is_array( $definition['general'] ?? null ) ? $definition['general'] : [];

		return array_filter( $general, [ self::class, 'is_entry' ] );
	}

	/**
	 * `Shape_Rules` checks that an entry's repeater, container and item are strings before anything else reads them.
	 */
	public static function is_entry( $entry ): bool {
		return is_array( $entry ) && isset( $entry[ self::REPEATER_KEY ] );
	}

	public static function find_entry( array $definition, string $repeater_id ): ?array {
		foreach ( self::get_entries( $definition ) as $entry ) {
			if ( $entry[ self::REPEATER_KEY ] === $repeater_id ) {
				return $entry;
			}
		}

		return null;
	}

	/**
	 * The repeater an entry follows, or the entry itself.
	 */
	public static function get_leader( array $definition, array $entry ): array {
		return isset( $entry[ self::FOLLOWS_KEY ] )
			? self::find_entry( $definition, $entry[ self::FOLLOWS_KEY ] ) ?? $entry
			: $entry;
	}

	/**
	 * @return array[] The leader and every repeater that follows it: their items pair by position.
	 */
	public static function get_group( array $definition, array $entry ): array {
		$leader = self::get_leader( $definition, $entry );
		$followers = array_filter(
			self::get_entries( $definition ),
			fn ( array $other ) => ( $other[ self::FOLLOWS_KEY ] ?? null ) === $leader[ self::REPEATER_KEY ]
		);

		return array_merge( [ $leader ], array_values( $followers ) );
	}

	/**
	 * @return array<string, string> Container part => item part. The first entry for a container wins.
	 */
	public static function get_items_by_container( array $definition ): array {
		$items = [];

		foreach ( self::get_entries( $definition ) as $entry ) {
			$items[ $entry[ self::CONTAINER_KEY ] ] ??= $entry[ self::ITEM_KEY ];
		}

		return $items;
	}

	/**
	 * What "Add" inserts: the entry's `prototype`, or the first item of the container in the template.
	 */
	public static function get_prototype( array $definition, array $entry ): ?array {
		if ( is_array( $entry[ self::PROTOTYPE_KEY ] ?? null ) ) {
			return $entry[ self::PROTOTYPE_KEY ];
		}

		$template = is_array( $definition['template'] ?? null ) ? $definition['template'] : [];

		return self::get_items( $template, $entry )[0] ?? null;
	}

	/**
	 * The editor inserts the prototype on "Add", so every repeater entry gets one, resolved from the template when unset.
	 */
	public static function with_prototypes( array $definition ): array {
		foreach ( self::get_entries( $definition ) as $index => $entry ) {
			$definition['general'][ $index ][ self::PROTOTYPE_KEY ] = self::get_prototype( $definition, $entry );
		}

		return $definition;
	}

	/**
	 * @return array[] The item elements in the repeater's container, in a template or an instance.
	 */
	public static function get_items( array $root, array $entry ): array {
		$container = self::find_part( $root, $entry[ self::CONTAINER_KEY ] );
		$children = is_array( $container['elements'] ?? null ) ? $container['elements'] : [];

		return array_values( array_filter(
			$children,
			fn ( $child ) => is_array( $child ) && ( $child[ Widget_Markers::PART_KEY ] ?? null ) === $entry[ self::ITEM_KEY ]
		) );
	}

	/**
	 * @return string[] The item part and every part inside it.
	 */
	public static function get_item_part_names( array $definition, array $entry ): array {
		$names = [ $entry[ self::ITEM_KEY ] ];
		$prototype = self::get_prototype( $definition, $entry );

		if ( null !== $prototype ) {
			Template_Parts::walk( $prototype, function ( array &$element, string $part ) use ( &$names ) {
				$names[] = $part;
			} );
		}

		return array_values( array_unique( $names ) );
	}

	/**
	 * @return string[] Every part that exists once per repeater item.
	 */
	public static function get_repeated_part_names( array $definition ): array {
		$names = [];

		foreach ( self::get_entries( $definition ) as $entry ) {
			$names = array_merge( $names, self::get_item_part_names( $definition, $entry ) );
		}

		return array_values( array_unique( $names ) );
	}

	public static function find_part( array $root, string $part ): ?array {
		$found = null;

		Template_Parts::walk( $root, function ( array &$element, string $element_part ) use ( $part, &$found ) {
			if ( null === $found && $element_part === $part ) {
				$found = $element;
			}
		} );

		return $found;
	}
}
