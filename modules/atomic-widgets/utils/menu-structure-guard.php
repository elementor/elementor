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
	const CODE_TOGGLE_ICON_ADDED = 'menu_toggle_icon_added';
	const CODE_OPERATION_SKIPPED = 'menu_structure_operation_skipped';

	const ACTION_ELEMENT_REMOVED = 'element_removed';
	const ACTION_MOVE_SKIPPED = 'move_skipped';

	const KIND_ENTRY_WITHOUT_ITEM = 'entry_without_item';
	const KIND_INCOMPLETE_MENU = 'incomplete_menu';
	const KIND_UNUSED_SUBMENU_LAYER = 'unused_submenu_layer';
	const KIND_ENTRY_IN_SUBMENU = 'entry_in_submenu';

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

	const MOVE_DESTINATION_CHILDREN = [
		self::MENU => [ self::ITEMS, self::TOGGLE ],
		self::ITEMS => [ self::ENTRY ],
		self::ENTRY => [ self::ITEM, self::SUBMENU_TRIGGER, self::SUBMENU ],
		self::TOGGLE => [ self::TOGGLE_CLOSED, self::TOGGLE_OPEN ],
	];

	const CONTENT_HOLDERS = [ self::ITEM, self::TOGGLE_CLOSED, self::TOGGLE_OPEN ];

	const MENU_STRUCTURE = [
		self::MENU,
		self::ITEMS,
		self::ENTRY,
		self::ITEM,
		self::TOGGLE,
		self::TOGGLE_CLOSED,
		self::TOGGLE_OPEN,
		self::SUBMENU_TRIGGER,
		self::SUBMENU,
	];

	const LOCKED_SHELLS = [ self::ITEMS, self::TOGGLE, self::TOGGLE_CLOSED, self::TOGGLE_OPEN ];

	const SHELLS_ALLOWED_ONCE = [ self::ITEMS, self::TOGGLE ];
	const ENTRY_PARTS_ALLOWED_ONCE = [ self::ITEM, self::SUBMENU_TRIGGER, self::SUBMENU ];
	const SUBMENU_LAYERS = [ self::SUBMENU_TRIGGER, self::SUBMENU ];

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
	 * Checks that a Menu or entry still has its required parts after its children are replaced.
	 *
	 * @param array   $parent           The Menu or entry being replaced.
	 * @param array[] $planned_children The children the parent keeps after the replacement.
	 *
	 * @return string|null The reason the replacement must be skipped, or null when the result is valid.
	 */
	public static function replacement_problem( array $parent, array $planned_children ): ?string {
		$planned_parent = $parent;
		$planned_parent['elements'] = $planned_children;
		$type = Nesting_Guard::get_type( $parent );

		if ( self::MENU === $type ) {
			return self::find_menu_problem( $planned_parent );
		}

		if ( self::ENTRY === $type && 0 === self::count_children_of_type( $planned_parent, self::ITEM ) ) {
			return self::explain_entry_needs_item();
		}

		if ( self::ITEMS === $type && 0 === self::count_children_of_type( $planned_parent, self::ENTRY ) ) {
			return self::explain_items_needs_entry();
		}

		if ( self::TOGGLE === $type ) {
			return self::toggle_replacement_problem( $planned_parent );
		}

		return null;
	}

	private static function toggle_replacement_problem( array $planned_toggle ): ?string {
		foreach ( [ self::TOGGLE_CLOSED, self::TOGGLE_OPEN ] as $state ) {
			if ( null === self::first_child_of_type( $planned_toggle, $state ) ) {
				/* translators: %s: missing toggle state element type */
				return sprintf( __( 'The <e-menu-toggle> of a Menu needs an <%s> child, so the replacement was left out.', 'elementor' ), $state );
			}
		}

		return null;
	}

	private static function explain_items_needs_entry(): string {
		return __( 'The <e-menu-items> of a Menu needs at least one entry, so the replacement was left out.', 'elementor' );
	}

	private static function explain_entry_needs_item(): string {
		return __( 'A Menu entry needs an <e-menu-item> that holds its content, so the replacement was left out.', 'elementor' );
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
		$omitted = [];
		$nodes = self::drop_entries_into_submenu( $nodes, $ancestors, $label, $omitted );
		$menu = null;

		foreach ( $ancestors as $ancestor ) {
			if ( self::MENU === Nesting_Guard::get_type( $ancestor ) ) {
				$menu = $ancestor;
			}
		}

		if ( null === $menu ) {
			return [
				'nodes' => $nodes,
				'omitted' => $omitted,
			];
		}

		$kept = [];
		$menu_kept = $menu;
		$parent_entry = self::nearest_entry( $ancestors );
		$seen_parts = [];

		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				$kept[] = $node;
				continue;
			}

			$type = Nesting_Guard::get_type( $node );

			if ( self::is_toggle_missing_a_state( $type, $node ) ) {
				$toggle_path = [ $index ];
				$reason = self::explain_toggle_missing_a_state();
				$omitted[] = self::removal( $node, $toggle_path, self::KIND_INCOMPLETE_MENU, $reason, '', $label );
				continue;
			}

			if ( self::is_submenu_layer_into_disabled_entry( $type, $parent_entry ) ) {
				$layer_path = [ $index ];
				$entry_id = $label( $parent_entry );
				$reason = self::explain_unused_layer( $entry_id );
				$omitted[] = self::removal( $node, $layer_path, self::KIND_UNUSED_SUBMENU_LAYER, $reason, $entry_id, $label );
				continue;
			}

			if ( self::is_second_shell_in_menu( $type, $menu_kept ) ) {
				$node_path = [ $index ];
				$existing_menu_id = (string) ( $menu['id'] ?? '' );
				$omitted[] = self::duplicate_shell_removal( $node, $node_path, $type, 'new', $existing_menu_id, $label );
				continue;
			}

			if ( self::is_second_part_in_entry( $type, $parent_entry ) || self::is_repeat_entry_part( $type, $seen_parts ) ) {
				$part_path = [ $index ];
				$entry_id = (string) ( $parent_entry['id'] ?? '' );
				$omitted[] = self::duplicate_shell_removal( $node, $part_path, $type, 'new', $entry_id, $label );
				continue;
			}

			if ( self::is_entry_part_allowed_once( $type ) ) {
				$seen_parts[ $type ] = true;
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

		if ( ! $found ) {
			return null;
		}

		$node = $found['node'];
		$type = Nesting_Guard::get_type( $node );

		if ( self::is_move_into_disallowed_destination( $tree, $operation, $type, $new_parent_id ) ) {
			return self::protection( $operation, $type, self::explain_disallowed_destination(), $new_parent_id );
		}

		if ( ! $found['parent'] ) {
			return null;
		}

		$parent = $found['parent'];
		$parent_type = Nesting_Guard::get_type( $parent );
		$parent_id = (string) ( $parent['id'] ?? '' );

		if ( self::is_locked_shell_or_entry_item( $type, $parent_type ) ) {
			return self::protection( $operation, $type, self::explain_locked_part( $parent_type, $parent_id ), $parent_id );
		}

		if ( self::is_submenu_layer_of_an_open_entry( $type, $parent_type, $parent ) ) {
			return self::protection( $operation, $type, self::explain_open_submenu( $parent_type, $parent_id ), $parent_id );
		}

		if ( self::removes_last_entry( $operation, $type, $parent, $new_parent_id ) ) {
			return self::protection( $operation, $type, self::explain_last_entry( $parent_type, $parent_id ), $parent_id );
		}

		return null;
	}

	private static function is_move_into_disallowed_destination( array $tree, string $operation, string $type, string $new_parent_id ): bool {
		if ( 'move' !== $operation || '' === $new_parent_id ) {
			return false;
		}

		$destination = self::find_with_parent( $tree, $new_parent_id, null );

		if ( null === $destination ) {
			return false;
		}

		$destination_type = Nesting_Guard::get_type( $destination['node'] );

		if ( in_array( $destination_type, self::CONTENT_HOLDERS, true ) ) {
			return in_array( $type, self::MENU_STRUCTURE, true );
		}

		if ( self::SUBMENU === $destination_type ) {
			return in_array( $type, self::MENU_STRUCTURE, true );
		}

		if ( ! array_key_exists( $destination_type, self::MOVE_DESTINATION_CHILDREN ) ) {
			return false;
		}

		return ! in_array( $type, self::MOVE_DESTINATION_CHILDREN[ $destination_type ], true );
	}

	private static function explain_disallowed_destination(): string {
		return __( 'That element cannot be placed inside this part of the Menu, so the move was left out.', 'elementor' );
	}

	private static function is_shell_allowed_once( string $type ): bool {
		return in_array( $type, self::SHELLS_ALLOWED_ONCE, true );
	}

	private static function is_second_shell_in_menu( string $type, array $menu_node ): bool {
		return self::is_shell_allowed_once( $type ) && self::count_children_of_type( $menu_node, $type ) > 0;
	}

	private static function drop_duplicate_entry_parts( array $entry, array $path, callable $label, array &$omitted ): array {
		$kept = [];
		$seen = [];

		foreach ( self::children_of( $entry ) as $index => $child ) {
			$type = is_array( $child ) ? Nesting_Guard::get_type( $child ) : '';

			if ( ! is_array( $child ) || ! self::is_repeat_entry_part( $type, $seen ) ) {
				if ( is_array( $child ) && in_array( $type, self::ENTRY_PARTS_ALLOWED_ONCE, true ) ) {
					$seen[ $type ] = true;
				}
				$kept[] = $child;
				continue;
			}

			$child_path = array_merge( $path, [ $index ] );
			$entry_id = $label( $entry );
			$omitted[] = self::duplicate_shell_removal( $child, $child_path, $type, 'extra', $entry_id, $label );
		}

		$entry['elements'] = $kept;

		return $entry;
	}

	private static function is_repeat_entry_part( string $type, array $seen ): bool {
		return self::is_entry_part_allowed_once( $type ) && isset( $seen[ $type ] );
	}

	private static function is_entry_part_allowed_once( string $type ): bool {
		return in_array( $type, self::ENTRY_PARTS_ALLOWED_ONCE, true );
	}

	private static function is_second_part_in_entry( string $type, ?array $entry ): bool {
		return null !== $entry
			&& in_array( $type, self::ENTRY_PARTS_ALLOWED_ONCE, true )
			&& self::count_children_of_type( $entry, $type ) > 0;
	}

	private static function is_repeat_shell( string $type, array $seen_ids ): bool {
		return self::is_shell_allowed_once( $type ) && isset( $seen_ids[ $type ] );
	}

	private static function is_toggle_missing_a_state( string $type, array $node ): bool {
		if ( self::TOGGLE !== $type ) {
			return false;
		}

		return null === self::first_child_of_type( $node, self::TOGGLE_CLOSED )
			|| null === self::first_child_of_type( $node, self::TOGGLE_OPEN );
	}

	private static function explain_toggle_missing_a_state(): string {
		return __( 'The <e-menu-toggle> of a Menu needs both a closed and an open state, so the toggle was left out.', 'elementor' );
	}

	private static function is_submenu_layer_into_disabled_entry( string $type, ?array $parent_entry ): bool {
		return null !== $parent_entry && self::is_submenu_layer( $type ) && ! self::is_submenu_on( $parent_entry );
	}

	private static function nearest_entry( array $ancestors ): ?array {
		$entry = null;

		foreach ( $ancestors as $ancestor ) {
			if ( self::ENTRY === Nesting_Guard::get_type( $ancestor ) ) {
				$entry = $ancestor;
			}
		}

		return $entry;
	}

	private static function explain_unused_layer( string $entry_id ): string {
		return sprintf(
			/* translators: %s: menu entry element id */
			__( 'The Submenu of <e-menu-entry id="%s"> is off, so its trigger and Submenu are not used and were left out.', 'elementor' ),
			$entry_id
		);
	}

	private static function is_submenu_layer( string $type ): bool {
		return in_array( $type, self::SUBMENU_LAYERS, true );
	}

	private static function is_locked_shell_or_entry_item( string $type, string $parent_type ): bool {
		$is_locked_shell = in_array( $type, self::LOCKED_SHELLS, true );
		$is_entry_item = self::ITEM === $type && self::ENTRY === $parent_type;

		return $is_locked_shell || $is_entry_item;
	}

	private static function is_submenu_layer_of_an_open_entry( string $type, string $parent_type, array $parent_node ): bool {
		return self::is_submenu_layer( $type ) && self::ENTRY === $parent_type && self::is_submenu_on( $parent_node );
	}

	private static function removes_last_entry( string $operation, string $type, array $parent_node, string $new_parent_id ): bool {
		$leaves_parent = 'delete' === $operation || ( 'move' === $operation && (string) ( $parent_node['id'] ?? '' ) !== $new_parent_id );

		return $leaves_parent && self::ENTRY === $type && 1 >= self::count_children_of_type( $parent_node, self::ENTRY );
	}

	private static function explain_locked_part( string $parent_type, string $parent_id ): string {
		/* translators: %1$s: parent element type, %2$s: parent element id */
		return sprintf( __( 'It is a locked part of the Menu structure (<%1$s id="%2$s">).', 'elementor' ), $parent_type, $parent_id );
	}

	private static function explain_open_submenu( string $parent_type, string $parent_id ): string {
		return sprintf(
			/* translators: %1$s: parent element type, %2$s: parent element id */
			__( 'The Submenu of <%1$s id="%2$s"> is turned on, so its trigger and Submenu are locked. Turn the Submenu off on the entry instead.', 'elementor' ),
			$parent_type,
			$parent_id
		);
	}

	private static function explain_last_entry( string $parent_type, string $parent_id ): string {
		/* translators: %1$s: parent element type, %2$s: parent element id */
		return sprintf( __( 'It is the last entry of <%1$s id="%2$s">, and a Menu needs at least one entry.', 'elementor' ), $parent_type, $parent_id );
	}

	private static function protection( string $operation, string $type, string $why, string $conflicts_with ): array {
		/* translators: %1$s: operation name, %2$s: element type, %3$s: explanation of why it was skipped */
		$reason = sprintf( __( 'The %1$s of <%2$s> was skipped and nothing changed. %3$s', 'elementor' ), $operation, $type, $why );

		return [
			'reason' => $reason,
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

			if ( self::SUBMENU === Nesting_Guard::get_type( $node ) ) {
				$node = self::drop_entries_from_submenu( $node, $node_path, $label, $omitted );
			}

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

	private static function drop_entries_from_submenu( array $submenu, array $path, callable $label, array &$omitted ): array {
		$kept = [];

		foreach ( $submenu['elements'] ?? [] as $index => $child ) {
			if ( is_array( $child ) && self::ENTRY === Nesting_Guard::get_type( $child ) ) {
				$omitted[] = self::entry_in_submenu_removal( $child, array_merge( $path, [ $index ] ), $label );
				continue;
			}

			$kept[ $index ] = $child;
		}

		$submenu['elements'] = $kept;

		return $submenu;
	}

	private static function drop_entries_into_submenu( array $nodes, array $ancestors, callable $label, array &$omitted ): array {
		$parent = end( $ancestors );

		if ( false === $parent || self::SUBMENU !== Nesting_Guard::get_type( $parent ) ) {
			return $nodes;
		}

		$kept = [];

		foreach ( $nodes as $index => $node ) {
			if ( is_array( $node ) && self::ENTRY === Nesting_Guard::get_type( $node ) ) {
				$omitted[] = self::entry_in_submenu_removal( $node, [ $index ], $label );
				continue;
			}

			$kept[] = $node;
		}

		return $kept;
	}

	private static function entry_in_submenu_removal( array $entry, array $path, callable $label ): array {
		return self::removal(
			$entry,
			$path,
			self::KIND_ENTRY_IN_SUBMENU,
			__( 'A Submenu holds only links, so the entry was left out.', 'elementor' ),
			'',
			$label
		);
	}

	private static function sanitize_entry( array $entry, array $path, callable $label, array &$omitted ): ?array {
		$children = self::children_of( $entry );

		if ( 0 === self::count_children_of_type( $entry, self::ITEM ) ) {
			self::forget_inside( $omitted, $path );
			$omitted[] = self::removal(
				$entry,
				$path,
				self::KIND_ENTRY_WITHOUT_ITEM,
				__( 'A Menu entry needs an <e-menu-item> that holds its content, so the entry was left out.', 'elementor' ),
				'',
				$label
			);

			return null;
		}

		$entry = self::drop_duplicate_entry_parts( $entry, $path, $label, $omitted );
		$children = self::children_of( $entry );

		if ( self::is_submenu_on( $entry ) ) {
			return $entry;
		}

		$kept = [];

		foreach ( $children as $index => $child ) {
			if ( is_array( $child ) && self::is_submenu_layer( Nesting_Guard::get_type( $child ) ) ) {
				$layer_path = array_merge( $path, [ $index ] );
				self::forget_inside( $omitted, $layer_path );
				$entry_id = $label( $entry );
				$reason = self::explain_unused_layer( $entry_id );
				$omitted[] = self::removal( $child, $layer_path, self::KIND_UNUSED_SUBMENU_LAYER, $reason, $entry_id, $label );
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
			return __( 'A Menu needs an <e-menu-items> child that holds its entries, so the Menu was left out.', 'elementor' );
		}

		if ( 0 === self::count_children_of_type( $items, self::ENTRY ) ) {
			return __( 'A Menu needs at least one valid entry and none was left, so the Menu was left out.', 'elementor' );
		}

		if ( ! $toggle ) {
			return __( 'A Menu needs an <e-menu-toggle> child for the collapsed layout, so the Menu was left out.', 'elementor' );
		}

		foreach ( [ self::TOGGLE_CLOSED, self::TOGGLE_OPEN ] as $state ) {
			if ( ! self::first_child_of_type( $toggle, $state ) ) {
				/* translators: %s: missing child element type */
				return sprintf( __( 'The <e-menu-toggle> of a Menu needs an <%s> child, so the Menu was left out.', 'elementor' ), $state );
			}
		}

		return null;
	}

	private static function drop_duplicate_shells( array $menu, array $path, callable $label, array &$omitted ): array {
		$kept = [];
		$seen = [];

		foreach ( self::children_of( $menu ) as $index => $child ) {
			$type = Nesting_Guard::get_type( $child );

			if ( self::is_repeat_shell( $type, $seen ) ) {
				$child_path = array_merge( $path, [ $index ] );
				$kept_id = (string) $seen[ $type ];
				$omitted[] = self::duplicate_shell_removal( $child, $child_path, $type, 'extra', $kept_id, $label );
				continue;
			}

			if ( self::is_shell_allowed_once( $type ) ) {
				$seen[ $type ] = (string) ( $child['id'] ?? '' );
			}

			$kept[] = $child;
		}

		$menu['elements'] = $kept;

		return $menu;
	}

	private static function duplicate_shell_removal( array $node, array $path, string $type, string $which, string $kept_id, callable $label ): array {
		/* translators: %1$s: shell element type, %2$s: which one is left out ("new" or "extra") */
		$reason = sprintf( __( 'The Menu already has an <%1$s>, so the %2$s one was left out.', 'elementor' ), $type, $which );

		return self::removal( $node, $path, self::KIND_INCOMPLETE_MENU, $reason, $kept_id, $label );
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
		$matching = array_filter( self::children_of( $node ), fn( $child ) => self::is_type( $child, $type ) );

		return count( $matching );
	}

	private static function is_type( array $node, string $type ): bool {
		return Nesting_Guard::get_type( $node ) === $type;
	}

	public static function is_submenu_on( array $entry ): bool {
		$flag = $entry['settings'][ self::SUBMENU_FLAG ] ?? null;
		$value = is_array( $flag ) ? ( $flag['value'] ?? null ) : $flag;

		return true === $value;
	}
}
