<?php

namespace Elementor\Modules\CompositeWidgets\ClosedStructure;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The items of repeaters that follow each other, paired by position. Copies placed before a definition linked its
 * repeaters can have lists of different lengths, so an item may have no pair.
 */
class Linked_Items {
	/**
	 * @return array<string, string> Repeater id => element id of the item paired with `$item_id` in that repeater.
	 */
	public static function get_ids( array $root, array $definition, string $item_id ): array {
		$entry = self::find_entry_of_item( $root, $definition, $item_id );

		if ( ! $entry ) {
			return [];
		}

		$position = self::get_position( $root, $entry, $item_id );
		$linked_ids = [];

		foreach ( Repeaters::get_group( $definition, $entry ) as $member ) {
			$linked_id = Repeaters::get_items( $root, $member )[ $position ]['id'] ?? null;

			if ( null !== $linked_id && $member !== $entry ) {
				$linked_ids[ $member[ Repeaters::REPEATER_KEY ] ] = $linked_id;
			}
		}

		return $linked_ids;
	}

	/**
	 * The item whose repeater's `min` and `max` apply: the leader's. An item without a pair isn't counted by them.
	 *
	 * @param array                                                 $root
	 * @param array                                                 $definition
	 * @param array{element: array, entry: array, container: array} $item
	 *
	 * @return array{element: array, entry: array, container: array}|null
	 */
	public static function get_leader_item( array $root, array $definition, array $item ): ?array {
		$leader = Repeaters::get_leader( $definition, $item['entry'] );

		if ( $leader === $item['entry'] ) {
			return $item;
		}

		$position = self::get_position( $root, $item['entry'], $item['element']['id'] );
		$element = Repeaters::get_items( $root, $leader )[ $position ] ?? null;

		return $element
			? [
				'element' => $element,
				'entry' => $leader,
				'container' => Repeaters::find_part( $root, $leader[ Repeaters::CONTAINER_KEY ] ),
			]
			: null;
	}

	/**
	 * Where a linked item goes after `$moved_id` moved in its own list. The index counts the container's children
	 * without the linked item, since a move takes the element out first.
	 *
	 * @return array{new_parent_id: string, index: int}|null
	 */
	public static function get_move( array $root, array $definition, string $moved_id, string $linked_id ): ?array {
		$moved_entry = self::find_entry_of_item( $root, $definition, $moved_id );
		$linked_entry = self::find_entry_of_item( $root, $definition, $linked_id );

		if ( ! $moved_entry || ! $linked_entry ) {
			return null;
		}

		$container = Repeaters::find_part( $root, $linked_entry[ Repeaters::CONTAINER_KEY ] );
		$siblings = array_values( array_filter( $container['elements'], fn ( array $child ) => $child['id'] !== $linked_id ) );
		$item_indexes = array_keys( array_filter(
			$siblings,
			fn ( array $child ) => ( $child[ Widget_Markers::PART_KEY ] ?? null ) === $linked_entry[ Repeaters::ITEM_KEY ]
		) );
		$position = self::get_position( $root, $moved_entry, $moved_id );
		$index_after_last_item = empty( $item_indexes ) ? count( $siblings ) : end( $item_indexes ) + 1;

		return [
			'new_parent_id' => $container['id'],
			'index' => $item_indexes[ $position ] ?? $index_after_last_item,
		];
	}

	private static function find_entry_of_item( array $root, array $definition, string $item_id ): ?array {
		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			if ( null !== self::get_position( $root, $entry, $item_id ) ) {
				return $entry;
			}
		}

		return null;
	}

	private static function get_position( array $root, array $entry, string $item_id ): ?int {
		$position = array_search( $item_id, array_column( Repeaters::get_items( $root, $entry ), 'id' ), true );

		return false === $position ? null : $position;
	}
}
