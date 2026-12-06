<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keeps the Menu structure valid on server writes without ever failing them.
 *
 * `sanitize()` filters out the parts of a Menu that cannot be repaired, and `protection_for()` says when an
 * operation on a locked part must be skipped. Both report in the same shape as `Nesting_Guard`.
 */
class Menu_Structure_Guard {

	const CODE_ELEMENT_REMOVED = 'menu_structure_element_removed';
	const CODE_REORDERED = 'menu_structure_reordered';
	const CODE_OPERATION_SKIPPED = 'menu_structure_operation_skipped';

	const ACTION_ELEMENT_REMOVED = 'element_removed';
	const ACTION_MOVE_SKIPPED = 'move_skipped';

	const KIND_ENTRY_WITHOUT_ITEM = 'entry_without_item';
	const KIND_INCOMPLETE_MENU = 'incomplete_menu';
	const KIND_UNUSED_SUBMENU_LAYER = 'unused_submenu_layer';

	const MENU = Menu_Element_Types::MENU;
	const ITEMS = Menu_Element_Types::ITEMS;
	const ENTRY = Menu_Element_Types::ENTRY;
	const ITEM = Menu_Element_Types::ITEM;
	const TOGGLE = Menu_Element_Types::TOGGLE;
	const TOGGLE_CLOSED = Menu_Element_Types::TOGGLE_CLOSED;
	const TOGGLE_OPEN = Menu_Element_Types::TOGGLE_OPEN;
	const SUBMENU_TRIGGER = Menu_Element_Types::SUBMENU_TRIGGER;
	const SUBMENU = Menu_Element_Types::SUBMENU;

	const SUBMENU_FLAG = 'submenu';

	const CHILD_ORDER = [
		self::MENU => [ self::ITEMS, self::TOGGLE ],
		self::ENTRY => [ self::ITEM, self::SUBMENU_TRIGGER, self::SUBMENU ],
		self::TOGGLE => [ self::TOGGLE_CLOSED, self::TOGGLE_OPEN ],
	];

	const LOCKED_SHELLS = [ self::ITEMS, self::TOGGLE, self::TOGGLE_CLOSED, self::TOGGLE_OPEN ];

	/**
	 * Removes what breaks the Menu structure: an entry without an item, submenu layers on an entry whose submenu is
	 * off, and a Menu that lacks its locked shells or has no entry left.
	 *
	 * @param array         $nodes   Element tree (or subtrees) to sanitize.
	 * @param callable|null $labeler Optional fn( array $node ): string naming an element in the report, defaults to its id.
	 *
	 * @return array{nodes: array, omitted: array<array{code: string, kind: string, element_id: string, element_type: string, action: string, reason: string, conflicts_with: string, path: int[]}>}
	 */
	public static function sanitize( array $nodes, ?callable $labeler = null ): array {
		$label = $labeler ?? fn( array $node ) => (string) ( $node['id'] ?? '' );
		$omitted = [];

		$clean = self::sanitize_nodes( $nodes, [], $label, $omitted );

		return [
			'nodes' => $clean,
			'omitted' => $omitted,
		];
	}

	/**
	 * Re-checks the Menu that the new subtrees are composed into, so a shell added to an existing Menu is caught.
	 *
	 * @param array[]       $nodes     Composed subtrees to check.
	 * @param array[]       $ancestors Chain of nodes from the document root to the composition parent.
	 * @param callable|null $labeler   Optional fn( array $node ): string naming an element in the report.
	 *
	 * @return array{nodes: array, omitted: array}
	 */
	public static function sanitize_into( array $nodes, array $ancestors, ?callable $labeler = null ): array {
		$label = $labeler ?? fn( array $node ) => (string) ( $node['id'] ?? '' );
		$menu = null;

		foreach ( $ancestors as $ancestor ) {
			if ( self::MENU === Nesting_Guard::get_type( $ancestor ) ) {
				$menu = $ancestor;
			}
		}

		if ( null === $menu ) {
			return [
				'nodes' => $nodes,
				'omitted' => [],
			];
		}

		$omitted = [];
		$kept = [];
		$menu_kept = $menu;

		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				$kept[] = $node;
				continue;
			}

			$type = Nesting_Guard::get_type( $node );

			if ( in_array( $type, [ self::ITEMS, self::TOGGLE ], true ) && self::count_children_of_type( $menu_kept, $type ) > 0 ) {
				$omitted[] = self::removal( $node, [ $index ], self::KIND_INCOMPLETE_MENU, sprintf( 'The Menu already has an <%s>, so the new one was left out.', $type ), (string) ( $menu['id'] ?? '' ), $label );
				continue;
			}

			$kept[] = $node;
			$menu_kept['elements'] = array_merge( self::children_of( $menu_kept ), [ $node ] );
		}

		return [
			'nodes' => $kept,
			'omitted' => $omitted,
		];
	}

	/**
	 * Position of a child among its parent's locked children, or null when the parent is not a Menu part.
	 */
	public static function canonical_rank( string $parent_type, string $child_type ): ?int {
		if ( ! isset( self::CHILD_ORDER[ $parent_type ] ) ) {
			return null;
		}

		$position = array_search( $child_type, self::CHILD_ORDER[ $parent_type ], true );

		return false === $position ? count( self::CHILD_ORDER[ $parent_type ] ) : $position;
	}

	/**
	 * Says whether an operation must be skipped because it would break the Menu structure.
	 *
	 * @param array  $tree       Whole document tree.
	 * @param string $element_id Element the operation targets.
	 * @param string $operation  `delete`, `move` or `duplicate`.
	 * @param string $new_parent_id Parent the element is moved to, for `move`.
	 *
	 * @return array{reason: string, conflicts_with: string}|null
	 */
	public static function protection_for( array $tree, string $element_id, string $operation, string $new_parent_id = '' ): ?array {
		$found = self::find_with_parent( $tree, $element_id, null );

		if ( ! $found || ! $found['parent'] ) {
			return null;
		}

		$node = $found['node'];
		$parent = $found['parent'];
		$type = Nesting_Guard::get_type( $node );
		$parent_type = Nesting_Guard::get_type( $parent );
		$parent_id = (string) ( $parent['id'] ?? '' );

		if ( in_array( $type, self::LOCKED_SHELLS, true ) || ( self::ITEM === $type && self::ENTRY === $parent_type ) ) {
			return self::protection( $operation, $type, sprintf( 'It is a locked part of the Menu structure (<%1$s id="%2$s">).', $parent_type, $parent_id ), $parent_id );
		}

		if ( in_array( $type, [ self::SUBMENU_TRIGGER, self::SUBMENU ], true ) && self::ENTRY === $parent_type && self::is_submenu_on( $parent ) ) {
			return self::protection( $operation, $type, sprintf( 'The Submenu of <%1$s id="%2$s"> is turned on, so its trigger and Submenu are locked. Turn the Submenu off on the entry instead.', $parent_type, $parent_id ), $parent_id );
		}

		$leaves_parent = 'delete' === $operation || ( 'move' === $operation && $new_parent_id !== $parent_id );

		if ( $leaves_parent && self::ENTRY === $type && 1 >= self::count_children_of_type( $parent, self::ENTRY ) ) {
			return self::protection( $operation, $type, sprintf( 'It is the last entry of <%1$s id="%2$s">, and a Menu needs at least one entry.', $parent_type, $parent_id ), $parent_id );
		}

		return null;
	}

	private static function protection( string $operation, string $type, string $why, string $conflicts_with ): array {
		return [
			'reason' => sprintf( 'The %1$s of <%2$s> was skipped and nothing changed. %3$s', $operation, $type, $why ),
			'conflicts_with' => $conflicts_with,
		];
	}

	private static function sanitize_nodes( array $nodes, array $path, callable $label, array &$omitted ): array {
		$clean = [];

		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				$clean[ $index ] = $node;
				continue;
			}

			$node_path = array_merge( $path, [ $index ] );

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$node['elements'] = self::sanitize_nodes( $node['elements'], $node_path, $label, $omitted );
			}

			$type = Nesting_Guard::get_type( $node );

			if ( self::ENTRY === $type ) {
				$node = self::sanitize_entry( $node, $node_path, $label, $omitted );

				if ( null === $node ) {
					continue;
				}
			}

			if ( self::MENU === $type ) {
				$node = self::drop_duplicate_shells( $node, $node_path, $label, $omitted );
				$problem = self::find_menu_problem( $node );

				if ( null !== $problem ) {
					self::forget_inside( $omitted, $node_path );
					$omitted[] = self::removal( $node, $node_path, self::KIND_INCOMPLETE_MENU, $problem, '', $label );
					continue;
				}
			}

			$clean[ $index ] = $node;
		}

		return array_values( $clean );
	}

	private static function sanitize_entry( array $entry, array $path, callable $label, array &$omitted ): ?array {
		$children = self::children_of( $entry );

		if ( 0 === self::count_children_of_type( $entry, self::ITEM ) ) {
			self::forget_inside( $omitted, $path );
			$omitted[] = self::removal(
				$entry,
				$path,
				self::KIND_ENTRY_WITHOUT_ITEM,
				'A Menu entry needs an <e-menu-item> that holds its content, so the entry was left out.',
				'',
				$label
			);

			return null;
		}

		if ( self::is_submenu_on( $entry ) ) {
			return $entry;
		}

		$kept = [];

		foreach ( $children as $index => $child ) {
			if ( is_array( $child ) && in_array( Nesting_Guard::get_type( $child ), [ self::SUBMENU_TRIGGER, self::SUBMENU ], true ) ) {
				$layer_path = array_merge( $path, [ $index ] );
				self::forget_inside( $omitted, $layer_path );
				$omitted[] = self::removal(
					$child,
					$layer_path,
					self::KIND_UNUSED_SUBMENU_LAYER,
					sprintf( 'The Submenu of <e-menu-entry id="%s"> is off, so its trigger and Submenu are not used and were left out.', $label( $entry ) ),
					$label( $entry ),
					$label
				);
				continue;
			}

			$kept[] = $child;
		}

		$entry['elements'] = $kept;

		return $entry;
	}

	private static function find_menu_problem( array $menu ): ?string {
		$items = self::first_child_of_type( $menu, self::ITEMS );
		$toggle = self::first_child_of_type( $menu, self::TOGGLE );

		if ( ! $items ) {
			return 'A Menu needs an <e-menu-items> child that holds its entries, so the Menu was left out.';
		}

		if ( 0 === self::count_children_of_type( $items, self::ENTRY ) ) {
			return 'A Menu needs at least one valid entry and none was left, so the Menu was left out.';
		}

		if ( ! $toggle ) {
			return 'A Menu needs an <e-menu-toggle> child for the collapsed layout, so the Menu was left out.';
		}

		foreach ( [ self::TOGGLE_CLOSED, self::TOGGLE_OPEN ] as $state ) {
			if ( ! self::first_child_of_type( $toggle, $state ) ) {
				return sprintf( 'The <e-menu-toggle> of a Menu needs an <%s> child, so the Menu was left out.', $state );
			}
		}

		return null;
	}

	private static function drop_duplicate_shells( array $menu, array $path, callable $label, array &$omitted ): array {
		$kept = [];
		$seen = [];

		foreach ( self::children_of( $menu ) as $index => $child ) {
			$type = Nesting_Guard::get_type( $child );

			if ( in_array( $type, [ self::ITEMS, self::TOGGLE ], true ) && isset( $seen[ $type ] ) ) {
				$omitted[] = self::removal( $child, array_merge( $path, [ $index ] ), self::KIND_INCOMPLETE_MENU, sprintf( 'The Menu already has an <%s>, so the extra one was left out.', $type ), (string) ( $seen[ $type ] ), $label );
				continue;
			}

			if ( in_array( $type, [ self::ITEMS, self::TOGGLE ], true ) ) {
				$seen[ $type ] = (string) ( $child['id'] ?? '' );
			}

			$kept[] = $child;
		}

		$menu['elements'] = $kept;

		return $menu;
	}

	private static function removal( array $node, array $path, string $kind, string $reason, string $conflicts_with, callable $label ): array {
		return [
			'code' => self::CODE_ELEMENT_REMOVED,
			'kind' => $kind,
			'element_id' => $label( $node ),
			'element_type' => Nesting_Guard::get_type( $node ),
			'action' => self::ACTION_ELEMENT_REMOVED,
			'reason' => $reason,
			'conflicts_with' => $conflicts_with,
			'path' => $path,
		];
	}

	private static function forget_inside( array &$omitted, array $container_path ): void {
		$omitted = array_values( array_filter(
			$omitted,
			fn( $entry ) => array_slice( $entry['path'], 0, count( $container_path ) ) !== $container_path
		) );
	}

	/**
	 * @return array[] The children that are element arrays.
	 */
	private static function children_of( array $node ): array {
		$children = $node['elements'] ?? [];

		return is_array( $children ) ? array_filter( $children, 'is_array' ) : [];
	}

	private static function find_with_parent( array $nodes, string $element_id, ?array $parent ): ?array {
		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			if ( ( $node['id'] ?? null ) === $element_id ) {
				return [
					'node' => $node,
					'parent' => $parent,
				];
			}

			$found = self::find_with_parent( self::children_of( $node ), $element_id, $node );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	private static function first_child_of_type( array $node, string $type ): ?array {
		foreach ( self::children_of( $node ) as $child ) {
			if ( Nesting_Guard::get_type( $child ) === $type ) {
				return $child;
			}
		}

		return null;
	}

	private static function count_children_of_type( array $node, string $type ): int {
		return count( array_filter( self::children_of( $node ), fn( $child ) => Nesting_Guard::get_type( $child ) === $type ) );
	}

	private static function is_submenu_on( array $entry ): bool {
		$flag = $entry['settings'][ self::SUBMENU_FLAG ] ?? null;
		$value = is_array( $flag ) ? ( $flag['value'] ?? null ) : $flag;

		return true === $value;
	}
}
