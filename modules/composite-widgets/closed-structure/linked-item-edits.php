<?php

namespace Elementor\Modules\CompositeWidgets\ClosedStructure;

use Elementor\Core\Utils\Document\Document_Mutator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Repeats a structural edit of a repeater item on its paired items, so linked repeaters stay in step.
 */
class Linked_Item_Edits {
	private Document_Mutator $mutator;

	public function __construct( Document_Mutator $mutator ) {
		$this->mutator = $mutator;
	}

	/**
	 * @param array                 $tree       The tree after the item itself was edited.
	 * @param string                $action
	 * @param array<string, string> $linked_ids Repeater id => element id of the paired item.
	 * @param callable              $get_move   Where a paired item goes: `fn ( array $tree, string $linked_id ): ?array{new_parent_id: string, index: int}`.
	 *
	 * @return array{tree: array, linked_items: array<array{repeater: string, element_id: string, new_element_id?: string}>}|\WP_Error
	 */
	public function apply( array $tree, string $action, array $linked_ids, callable $get_move ) {
		$linked_items = [];

		foreach ( $linked_ids as $repeater_id => $linked_id ) {
			$edit = $this->apply_to_item( $tree, $action, $linked_id, $get_move );

			if ( is_wp_error( $edit ) ) {
				return $edit;
			}

			$tree = $edit['tree'];
			unset( $edit['tree'] );

			$linked_items[] = [
				'repeater' => (string) $repeater_id,
				'element_id' => $linked_id,
			] + $edit;
		}

		return [
			'tree' => $tree,
			'linked_items' => $linked_items,
		];
	}

	/**
	 * @return array{tree: array, new_element_id?: string}|\WP_Error
	 */
	private function apply_to_item( array $tree, string $action, string $linked_id, callable $get_move ) {
		if ( Closed_Structure::DUPLICATE_ACTION === $action ) {
			return $this->mutator->duplicate( $tree, $linked_id );
		}

		if ( Closed_Structure::MOVE_ACTION === $action ) {
			$move = $get_move( $tree, $linked_id );
			$new_tree = $this->mutator->move( $tree, $linked_id, $move['new_parent_id'] ?? '', $move['index'] ?? null );
		} else {
			$new_tree = $this->mutator->remove( $tree, $linked_id );
		}

		return is_wp_error( $new_tree ) ? $new_tree : [ 'tree' => $new_tree ];
	}
}
