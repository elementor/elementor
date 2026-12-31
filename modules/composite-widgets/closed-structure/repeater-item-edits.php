<?php

namespace Elementor\Modules\CompositeWidgets\ClosedStructure;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A repeater item is the one locked element with structural edits: it can be deleted or duplicated within the
 * repeater's `min` and `max`, and moved inside its own list.
 */
class Repeater_Item_Edits {
	const MIN_PATH_LENGTH = 3;
	const ACTIONS = [ Closed_Structure::DELETE_ACTION, Closed_Structure::DUPLICATE_ACTION, Closed_Structure::MOVE_ACTION ];

	/**
	 * @param array[] $path       Nodes from the top of the tree down to the element, the element included.
	 * @param array   $definition The definition of the widget root that closes the element.
	 *
	 * @return array{element: array, entry: array, container: array}|null
	 */
	public static function find_item( array $path, array $definition ): ?array {
		if ( count( $path ) < self::MIN_PATH_LENGTH ) {
			return null;
		}

		$element = array_pop( $path );
		$container = end( $path );

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			$is_item = ( $element[ Widget_Markers::PART_KEY ] ?? null ) === $entry[ Repeaters::ITEM_KEY ];
			$is_container = ( $container[ Widget_Markers::PART_KEY ] ?? null ) === $entry[ Repeaters::CONTAINER_KEY ];

			if ( $is_item && $is_container ) {
				return [
					'element' => $element,
					'entry' => $entry,
					'container' => $container,
				];
			}
		}

		return null;
	}

	public static function allows_action( string $action ): bool {
		return in_array( $action, self::ACTIONS, true );
	}

	/**
	 * @param array{element: array, entry: array, container: array} $item
	 */
	public static function get_edit_error( array $item, string $action, ?string $new_parent_id ): ?\WP_Error {
		switch ( $action ) {
			case Closed_Structure::DELETE_ACTION:
				return self::delete_error( $item );
			case Closed_Structure::DUPLICATE_ACTION:
				return self::duplicate_error( $item );
			case Closed_Structure::MOVE_ACTION:
				return self::move_error( $item, $new_parent_id );
		}

		return null;
	}

	public static function get_add_error( array $entry, int $item_count ): ?\WP_Error {
		if ( ! self::is_full( $entry, $item_count ) ) {
			return null;
		}

		return self::limit_error(
			/* translators: 1: repeater id, 2: maximum item count */
			sprintf( __( 'An item can’t be added: repeater "%1$s" takes at most %2$d items.', 'elementor' ), $entry[ Repeaters::REPEATER_KEY ], $entry[ Repeaters::MAX_KEY ] )
		);
	}

	/**
	 * @return array<string, string> Element id of each item of the root => its repeater id.
	 */
	public static function get_item_ids( array $root, array $definition ): array {
		$item_ids = [];

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			foreach ( Repeaters::get_items( $root, $entry ) as $item ) {
				if ( is_string( $item['id'] ?? null ) ) {
					$item_ids[ $item['id'] ] = $entry[ Repeaters::REPEATER_KEY ];
				}
			}
		}

		return $item_ids;
	}

	private static function delete_error( array $item ): ?\WP_Error {
		$min = $item['entry'][ Repeaters::MIN_KEY ] ?? 0;

		if ( self::count_items( $item ) > $min ) {
			return null;
		}

		return self::limit_error(
			/* translators: 1: element ID, 2: repeater id, 3: minimum item count */
			sprintf( __( 'Item "%1$s" can’t be deleted: repeater "%2$s" needs at least %3$d items.', 'elementor' ), $item['element']['id'], $item['entry'][ Repeaters::REPEATER_KEY ], $min )
		);
	}

	private static function duplicate_error( array $item ): ?\WP_Error {
		if ( ! self::is_full( $item['entry'], self::count_items( $item ) ) ) {
			return null;
		}

		return self::limit_error(
			/* translators: 1: element ID, 2: repeater id, 3: maximum item count */
			sprintf( __( 'Item "%1$s" can’t be duplicated: repeater "%2$s" takes at most %3$d items.', 'elementor' ), $item['element']['id'], $item['entry'][ Repeaters::REPEATER_KEY ], $item['entry'][ Repeaters::MAX_KEY ] )
		);
	}

	private static function is_full( array $entry, int $item_count ): bool {
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		return null !== $max && $item_count >= $max;
	}

	private static function move_error( array $item, ?string $new_parent_id ): ?\WP_Error {
		$container_id = (string) ( $item['container']['id'] ?? '' );

		if ( $new_parent_id === $container_id ) {
			return null;
		}

		return new \WP_Error(
			Closed_Structure::ERROR_CODE,
			/* translators: 1: element ID, 2: container element ID */
			sprintf( __( 'Item "%1$s" can only move inside its own list: use new_parent_id "%2$s" (the index is optional).', 'elementor' ), $item['element']['id'], $container_id ),
			[
				'status' => \WP_Http::BAD_REQUEST,
				'element_id' => $item['element']['id'],
			]
		);
	}

	private static function count_items( array $item ): int {
		return count( Repeaters::get_items( $item['container'], $item['entry'] ) );
	}

	private static function limit_error( string $message ): \WP_Error {
		return new \WP_Error( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $message, [ 'status' => \WP_Http::BAD_REQUEST ] );
	}
}
