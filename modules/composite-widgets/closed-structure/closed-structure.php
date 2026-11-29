<?php

namespace Elementor\Modules\CompositeWidgets\ClosedStructure;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Walking up from an element, the first boundary decides: a widget root with a registered
 * definition closes its subtree, an open slot opens it again.
 */
class Closed_Structure {
	const ERROR_CODE = 'elementor_widget_structure_closed';
	const REPEATER_LIMIT_ERROR_CODE = 'elementor_widget_repeater_limit';
	const DOCUMENT_ROOT_ID = 'document';
	const DELETE_ACTION = 'delete';
	const DUPLICATE_ACTION = 'duplicate';
	const MOVE_ACTION = 'move';
	const MIN_ITEM_PATH_LENGTH = 3;

	private Widgets_Definitions_Registry $registry;

	public function __construct( Widgets_Definitions_Registry $registry ) {
		$this->registry = $registry;
	}

	public function is_element_locked( array $tree, string $element_id ): bool {
		$path = $this->find_path( $tree, $element_id );

		if ( null === $path ) {
			return false;
		}

		array_pop( $path );

		return $this->is_closed_by( $path );
	}

	public function is_insertion_locked( array $tree, string $parent_id ): bool {
		if ( self::DOCUMENT_ROOT_ID === $parent_id ) {
			return false;
		}

		$path = $this->find_path( $tree, $parent_id );

		return null !== $path && $this->is_closed_by( $path );
	}

	/**
	 * A locked element can't be deleted, duplicated or moved, except a repeater item: it can be deleted or duplicated
	 * within the repeater's `min` and `max`, and moved inside its own list.
	 */
	public function get_locked_element_error( array $tree, string $action, string $element_id, ?string $new_parent_id = null ): ?\WP_Error {
		$item = $this->find_repeater_item( $tree, $element_id );

		if ( null === $item ) {
			return $this->element_error( $element_id );
		}

		$entry = $item['entry'];
		$container_id = (string) ( $item['container']['id'] ?? '' );
		$count = count( Repeaters::get_items( $item['container'], $entry ) );
		$min = $entry[ Repeaters::MIN_KEY ] ?? 0;
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		if ( self::DELETE_ACTION === $action && $count <= $min ) {
			return $this->repeater_limit_error(
				/* translators: 1: element ID, 2: repeater id, 3: minimum item count */
				sprintf( __( 'Item "%1$s" can’t be deleted: repeater "%2$s" needs at least %3$d items.', 'elementor' ), $element_id, $entry[ Repeaters::REPEATER_KEY ], $min )
			);
		}

		if ( self::DUPLICATE_ACTION === $action && null !== $max && $count >= $max ) {
			return $this->repeater_limit_error(
				/* translators: 1: element ID, 2: repeater id, 3: maximum item count */
				sprintf( __( 'Item "%1$s" can’t be duplicated: repeater "%2$s" takes at most %3$d items.', 'elementor' ), $element_id, $entry[ Repeaters::REPEATER_KEY ], $max )
			);
		}

		if ( self::MOVE_ACTION === $action && $new_parent_id !== $container_id ) {
			return new \WP_Error(
				self::ERROR_CODE,
				/* translators: 1: element ID, 2: container element ID */
				sprintf( __( 'Item "%1$s" can only move inside its own list: use new_parent_id "%2$s" with an index.', 'elementor' ), $element_id, $container_id ),
				[
					'status' => \WP_Http::BAD_REQUEST,
					'element_id' => $element_id,
				]
			);
		}

		return null;
	}

	/**
	 * @return array<string, string> Element id of every repeater item in the tree => its repeater id.
	 */
	public function get_repeater_item_ids( array $elements ): array {
		$item_ids = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( $this->is_registered_widget_root( $element ) ) {
				$item_ids += $this->get_root_item_ids( $element );
			}

			$item_ids += $this->get_repeater_item_ids( $element['elements'] ?? [] );
		}

		return $item_ids;
	}

	public function element_error( string $element_id ): \WP_Error {
		return new \WP_Error(
			self::ERROR_CODE,
			sprintf(
				/* translators: %s: element ID */
				__( 'Element "%s" is inside a widget, so it can’t be moved, duplicated or deleted. Use action=update to change its content or styles.', 'elementor' ),
				$element_id
			),
			[
				'status' => \WP_Http::BAD_REQUEST,
				'element_id' => $element_id,
			]
		);
	}

	public function target_error( string $parent_id ): \WP_Error {
		return new \WP_Error(
			self::ERROR_CODE,
			$this->target_error_message( $parent_id ),
			[ 'status' => \WP_Http::BAD_REQUEST ]
		);
	}

	public function target_error_message( string $parent_id ): string {
		return sprintf(
			/* translators: %s: parent element ID */
			__( 'Element "%s" is inside a widget, so elements can’t be added to it or moved into it.', 'elementor' ),
			$parent_id
		);
	}

	/**
	 * `isLocked` is saved with each part, but a widget's definition can stop being registered: a site
	 * widget is deleted, or the plugin that registered it is deactivated. Re-deriving it on editor load
	 * keeps the UI in line with the guard: parts are locked only while their widget closes them.
	 */
	public function sync_locks( array $elements ): array {
		return $this->sync_locks_below( $elements, false );
	}

	public static function contains_widget_root( array $elements ): bool {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element[ Widget_Markers::WIDGET_KEY ] ) || self::contains_widget_root( $element['elements'] ?? [] ) ) {
				return true;
			}
		}

		return false;
	}

	private function sync_locks_below( array $elements, bool $is_closed ): array {
		foreach ( $elements as $index => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( '' !== Widget_Markers::sanitize_part( $element[ Widget_Markers::PART_KEY ] ?? null ) ) {
				$element = $this->with_lock( $element, $is_closed );
			}

			if ( is_array( $element['elements'] ?? null ) ) {
				$element['elements'] = $this->sync_locks_below( $element['elements'], $this->closes_children( $element, $is_closed ) );
			}

			$elements[ $index ] = $element;
		}

		return $elements;
	}

	private function with_lock( array $element, bool $is_locked ): array {
		if ( $is_locked ) {
			$element[ Widget_Instance_Factory::LOCKED_KEY ] = true;
		} else {
			unset( $element[ Widget_Instance_Factory::LOCKED_KEY ] );
		}

		return $element;
	}

	private function closes_children( array $element, bool $is_closed ): bool {
		if ( $this->is_slot( $element ) ) {
			return false;
		}

		return $is_closed || $this->is_registered_widget_root( $element );
	}

	private function repeater_limit_error( string $message ): \WP_Error {
		return new \WP_Error( self::REPEATER_LIMIT_ERROR_CODE, $message, [ 'status' => \WP_Http::BAD_REQUEST ] );
	}

	/**
	 * @return array{entry: array, container: array}|null
	 */
	private function find_repeater_item( array $tree, string $element_id ): ?array {
		$path = $this->find_path( $tree, $element_id );

		if ( null === $path || count( $path ) < self::MIN_ITEM_PATH_LENGTH ) {
			return null;
		}

		$element = array_pop( $path );
		$container = end( $path );
		$root = $this->find_closing_root( $path );

		foreach ( $root ? Repeaters::get_entries( $this->get_definition( $root ) ) : [] as $entry ) {
			$is_item = ( $element[ Widget_Markers::PART_KEY ] ?? null ) === $entry[ Repeaters::ITEM_KEY ];
			$is_container = ( $container[ Widget_Markers::PART_KEY ] ?? null ) === $entry[ Repeaters::CONTAINER_KEY ];

			if ( $is_item && $is_container ) {
				return [
					'entry' => $entry,
					'container' => $container,
				];
			}
		}

		return null;
	}

	private function get_root_item_ids( array $root ): array {
		$item_ids = [];

		foreach ( Repeaters::get_entries( $this->get_definition( $root ) ) as $entry ) {
			foreach ( Repeaters::get_items( $root, $entry ) as $item ) {
				if ( is_string( $item['id'] ?? null ) ) {
					$item_ids[ $item['id'] ] = $entry[ Repeaters::REPEATER_KEY ];
				}
			}
		}

		return $item_ids;
	}

	private function get_definition( array $root ): array {
		$marker = Widget_Markers::sanitize_widget( $root[ Widget_Markers::WIDGET_KEY ] ?? null );

		return empty( $marker ) ? [] : ( $this->registry->get( $marker['id'] ) ?? [] );
	}

	private function is_closed_by( array $ancestors ): bool {
		return null !== $this->find_closing_root( $ancestors );
	}

	private function find_closing_root( array $ancestors ): ?array {
		foreach ( array_reverse( $ancestors ) as $node ) {
			if ( $this->is_slot( $node ) ) {
				return null;
			}

			if ( $this->is_registered_widget_root( $node ) ) {
				return $node;
			}
		}

		return null;
	}

	private function is_slot( array $node ): bool {
		return Widget_Markers::sanitize_slot( $node[ Widget_Markers::SLOT_KEY ] ?? null )
			&& '' !== Widget_Markers::sanitize_part( $node[ Widget_Markers::PART_KEY ] ?? null );
	}

	private function is_registered_widget_root( array $node ): bool {
		$marker = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );

		return ! empty( $marker ) && null !== $this->registry->get( $marker['id'] );
	}

	/**
	 * @return array[]|null Nodes from the top of the tree down to the element, the element included.
	 */
	private function find_path( array $elements, string $element_id ): ?array {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( ( $element['id'] ?? null ) === $element_id ) {
				return [ $element ];
			}

			$path = $this->find_path( $element['elements'] ?? [], $element_id );

			if ( null !== $path ) {
				return array_merge( [ $element ], $path );
			}
		}

		return null;
	}
}
