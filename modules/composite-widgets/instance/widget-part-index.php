<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Indexes a widget's parts so the composition appliers can configure each one with its own schema: `<prefix>.<part>`,
 * and each repeater item's parts as `<prefix>.<repeater id>.<n>.<part>`, `n` counting the items from 0. With an empty
 * prefix the keys are `<part>` and `<repeater id>.<n>.<part>`. A repeated part (one per item) has no single element to
 * configure, so only its item keys are indexed.
 */
class Widget_Part_Index {
	const SEPARATOR = '.';

	public static function get_part_key( string $prefix, string $part ): string {
		return self::join( [ $prefix, $part ] );
	}

	public static function get_item_key( string $prefix, string $repeater_id, int $item_index ): string {
		return self::join( [ $prefix, $repeater_id, (string) $item_index ] );
	}

	/**
	 * @param array<string, array&> $index      Gets a reference to each part element of `$root`.
	 * @param array                 $root       A widget instance or template root, changed through the references.
	 * @param array                 $definition The widget definition, for its repeaters.
	 * @param string                $prefix
	 *
	 * @return string[] Part keys that were already in the index, so they weren't added.
	 */
	public static function add( array &$index, array &$root, array $definition, string $prefix ): array {
		$taken = [];
		$repeaters_by_part = self::get_repeaters_by_part( $definition );

		Template_Parts::walk( $root, function ( array &$element, string $part ) use ( &$index, &$taken, $prefix, $repeaters_by_part ): void {
			if ( ! isset( $repeaters_by_part[ $part ] ) ) {
				self::add_element( $index, self::get_part_key( $prefix, $part ), $element, $taken );
			}
		} );

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			self::add_item_parts( $index, $root, $entry, $prefix, $taken );
		}

		return $taken;
	}

	/**
	 * @return array<string, string> Repeated part => its repeater id.
	 */
	public static function get_repeaters_by_part( array $definition ): array {
		$repeaters_by_part = [];

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			foreach ( Repeaters::get_item_part_names( $definition, $entry ) as $part ) {
				$repeaters_by_part[ $part ] ??= $entry[ Repeaters::REPEATER_KEY ];
			}
		}

		return $repeaters_by_part;
	}

	private static function add_item_parts( array &$index, array &$root, array $entry, string $prefix, array &$taken ): void {
		Template_Parts::walk( $root, function ( array &$container, string $part ) use ( &$index, $entry, $prefix, &$taken ): void {
			if ( $part !== $entry[ Repeaters::CONTAINER_KEY ] || ! is_array( $container['elements'] ?? null ) ) {
				return;
			}

			$item_index = 0;

			foreach ( array_keys( $container['elements'] ) as $child_key ) {
				if ( ( $container['elements'][ $child_key ][ Widget_Markers::PART_KEY ] ?? null ) !== $entry[ Repeaters::ITEM_KEY ] ) {
					continue;
				}

				$item_key = self::get_item_key( $prefix, $entry[ Repeaters::REPEATER_KEY ], $item_index++ );

				Template_Parts::walk( $container['elements'][ $child_key ], function ( array &$element, string $item_part ) use ( &$index, $item_key, &$taken ): void {
					self::add_element( $index, self::get_part_key( $item_key, $item_part ), $element, $taken );
				} );
			}
		} );
	}

	private static function add_element( array &$index, string $key, array &$element, array &$taken ): void {
		if ( isset( $index[ $key ] ) ) {
			$taken[] = $key;
			return;
		}

		$index[ $key ] = &$element;
	}

	private static function join( array $segments ): string {
		return implode( self::SEPARATOR, array_filter( $segments, fn ( string $segment ) => '' !== $segment ) );
	}
}
