<?php

namespace Elementor\Modules\CompositeWidgets\ClosedStructure;

use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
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
	 * For a locked element: repeater items allow some edits (`Repeater_Item_Edits`), every other part allows none.
	 */
	public function get_structure_edit_error( array $tree, string $action, string $element_id, ?string $new_parent_id = null ): ?\WP_Error {
		$item = $this->find_repeater_item( $tree, $element_id );

		if ( null === $item || ! Repeater_Item_Edits::allows_action( $action ) ) {
			return $this->element_error( $element_id );
		}

		if ( self::MOVE_ACTION !== $action ) {
			$root = $this->find_root_of( $tree, $element_id );
			$item = Linked_Items::get_leader_item( $root, $this->get_definition( $root ), $item );
		}

		return $item ? Repeater_Item_Edits::get_edit_error( $item, $action, $new_parent_id ) : null;
	}

	/**
	 * Repeats a structural edit of a repeater item on the items paired with it. Any other element has no pairs.
	 *
	 * @param array            $previous_tree The tree before the edit, where the pairs still line up.
	 * @param array            $tree          The tree after the edit.
	 * @param string           $action
	 * @param string           $element_id
	 * @param Document_Mutator $mutator
	 *
	 * @return array{tree: array, linked_items: array[]}|\WP_Error
	 */
	public function apply_linked_item_edits( array $previous_tree, array $tree, string $action, string $element_id, Document_Mutator $mutator ) {
		$root = $this->find_root_of( $previous_tree, $element_id );
		$linked_ids = $root ? Linked_Items::get_ids( $root, $this->get_definition( $root ), $element_id ) : [];

		return ( new Linked_Item_Edits( $mutator ) )->apply(
			$tree,
			$action,
			$linked_ids,
			fn ( array $current_tree, string $linked_id ) => $this->get_linked_item_move( $current_tree, $element_id, $linked_id )
		);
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
				$item_ids += Repeater_Item_Edits::get_item_ids( $element, $this->get_definition( $element ) );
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
	 * `isLocked` isn't saved on parts: whether a part is locked depends on its widget being registered,
	 * which changes when a site widget is deleted or the plugin that registered it is deactivated.
	 * Deriving it on editor load keeps the UI in line with the guard: parts are locked only while their
	 * widget closes them.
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

	private function find_repeater_item( array $tree, string $element_id ): ?array {
		$root = $this->find_root_of( $tree, $element_id );

		return null === $root ? null : Repeater_Item_Edits::find_item( $this->find_path( $tree, $element_id ), $this->get_definition( $root ) );
	}

	/**
	 * @return array{new_parent_id: string, index: int}|null
	 */
	private function get_linked_item_move( array $tree, string $moved_id, string $linked_id ): ?array {
		$root = $this->find_root_of( $tree, $moved_id );

		return $root ? Linked_Items::get_move( $root, $this->get_definition( $root ), $moved_id, $linked_id ) : null;
	}

	private function find_root_of( array $tree, string $element_id ): ?array {
		$path = $this->find_path( $tree, $element_id );

		return null === $path ? null : $this->find_closing_root( array_slice( $path, 0, -1 ) );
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
