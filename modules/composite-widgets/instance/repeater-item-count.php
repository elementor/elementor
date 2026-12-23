<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Sets how many items a repeater's list starts with: the template's items first, then new copies of the repeater's
 * prototype after the last one.
 */
class Repeater_Item_Count {
	/**
	 * @param array              $root
	 * @param array              $definition
	 * @param array<string, int> $item_counts Repeater id => item count.
	 * @param callable           $create_item Builds a new item from the prototype: `fn ( array $prototype ): array`.
	 */
	public static function apply( array $root, array $definition, array $item_counts, callable $create_item ): array {
		foreach ( $item_counts as $repeater_id => $count ) {
			$entry = Repeaters::find_entry( $definition, (string) $repeater_id );
			$prototype = $entry ? Repeaters::get_prototype( $definition, $entry ) : null;

			if ( ! $entry || ! $prototype ) {
				continue;
			}

			Template_Parts::walk( $root, function ( array &$element, string $part ) use ( $entry, $prototype, $count, $create_item ): void {
				if ( $part !== $entry[ Repeaters::CONTAINER_KEY ] ) {
					return;
				}

				$item_part = $entry[ Repeaters::ITEM_KEY ];
				$children = self::keep_first_items( $element['elements'] ?? [], $item_part, $count );
				$missing = max( 0, $count - self::count_items( $children, $item_part ) );
				$new_items = array_map( $create_item, array_fill( 0, $missing, $prototype ) );

				$element['elements'] = self::insert_after_last_item( $children, $item_part, $new_items );
			} );
		}

		return $root;
	}

	private static function keep_first_items( array $children, string $item_part, int $count ): array {
		$kept_items = 0;

		return array_values( array_filter( $children, function ( $child ) use ( $item_part, $count, &$kept_items ) {
			return ! self::is_item( $child, $item_part ) || ++$kept_items <= $count;
		} ) );
	}

	private static function insert_after_last_item( array $children, string $item_part, array $new_items ): array {
		$item_indexes = array_keys( array_filter( $children, fn ( $child ) => self::is_item( $child, $item_part ) ) );
		$insert_at = empty( $item_indexes ) ? count( $children ) : end( $item_indexes ) + 1;

		array_splice( $children, $insert_at, 0, $new_items );

		return $children;
	}

	private static function count_items( array $children, string $item_part ): int {
		return count( array_filter( $children, fn ( $child ) => self::is_item( $child, $item_part ) ) );
	}

	private static function is_item( $child, string $item_part ): bool {
		return is_array( $child ) && ( $child[ Widget_Markers::PART_KEY ] ?? null ) === $item_part;
	}
}
