<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Nesting_Guard {

	const CODE_LINK_REMOVED = 'nesting_link_removed';
	const CODE_ELEMENT_REMOVED = 'nesting_element_removed';
	const CODE_MOVE_SKIPPED = 'nesting_move_skipped';

	const ACTION_LINK_REMOVED = 'link_removed';
	const ACTION_ELEMENT_REMOVED = 'element_removed';

	const KIND_LINK_IN_LINK = 'link_in_link';
	const KIND_MENU_IN_LINK = 'menu_in_link';
	const KIND_MENU_IN_MENU = 'menu_in_menu';

	const MENU_TYPE = Menu_Element_Types::MENU;
	const SUBMENU_TYPE = Menu_Element_Types::SUBMENU;
	const ANCHOR_TAG = 'a';

	/**
	 * Removes whatever breaks link/Menu nesting rules and reports what it left out and why.
	 *
	 * - A link nested in another link loses its link (the element stays, the outer link wins).
	 * - A Menu nested in a link or in another Menu is removed (a Menu is allowed inside a Submenu).
	 * - When a touched element would wrap existing links or Menus, its own link is dropped instead,
	 *   so an edit never damages elements it did not touch.
	 *
	 * @param array    $nodes     Element tree (or subtrees) to sanitize.
	 * @param array    $ancestors Ancestor chain, outermost first, that the nodes are placed under and cannot be changed.
	 * @param string[] $baseline  Violation keys that already exist and must be left alone (see collect_violation_keys()).
	 * @param callable $labeler   Optional fn( array $node ): string naming an element in the report, defaults to its id.
	 * @param string[] $touched   Ids of elements the operation changed; their own link is dropped before anything inside them.
	 *
	 * @return array{nodes: array, omitted: array<array{code: string, kind: string, element_id: string, element_type: string, action: string, reason: string, conflicts_with: string, path: int[]}>}
	 */
	public static function sanitize( array $nodes, array $ancestors = [], array $baseline = [], ?callable $labeler = null, array $touched = [] ): array {
		$run = [
			'label' => $labeler ?? fn( array $node ) => (string) ( $node['id'] ?? '' ),
			'baseline' => array_flip( $baseline ),
			'touched' => array_flip( $touched ),
		];
		$context = self::context_from_ancestors( $ancestors );
		$omitted = [];

		$clean = self::sanitize_nodes( $nodes, $context['anchor'], $context['menu'], [], $run, $omitted );

		return [
			'nodes' => $clean,
			'omitted' => $omitted,
		];
	}

	/**
	 * @return string[] Keys identifying each violation currently present in the tree.
	 */
	public static function collect_violation_keys( array $tree ): array {
		$result = self::sanitize( $tree );

		return array_map(
			fn( $entry ) => self::violation_key( $entry['kind'], $entry['element_id'], $entry['conflicts_with'] ),
			$result['omitted']
		);
	}

	public static function find_ancestor_chain( array $nodes, string $target_id, array $chain = [] ): array {
		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$next_chain = array_merge( $chain, [ $node ] );

			if ( (string) ( $node['id'] ?? '' ) === $target_id ) {
				return $next_chain;
			}

			$found = self::find_ancestor_chain( $node['elements'] ?? [], $target_id, $next_chain );

			if ( ! empty( $found ) ) {
				return $found;
			}
		}

		return [];
	}

	public static function contains_element( array $nodes, string $element_id ): bool {
		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			if ( (string) ( $node['id'] ?? '' ) === $element_id || self::contains_element( $node['elements'] ?? [], $element_id ) ) {
				return true;
			}
		}

		return false;
	}

	private static function sanitize_nodes( array $nodes, ?array $anchor, ?array $menu, array $path, array $run, array &$omitted ): array {
		$clean = [];

		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				$clean[] = $node;
				continue;
			}

			$node_path = array_merge( $path, [ $index ] );
			$type = self::get_type( $node );
			$entry_node = [
				'node' => $node,
				'path' => $node_path,
			];

			if ( self::MENU_TYPE === $type ) {
				$menu_conflict = self::find_menu_conflict( $anchor, $menu );

				if ( $menu_conflict && ! self::is_known( $run, $menu_conflict['kind'], $node, $menu_conflict['container']['node'] ) ) {
					$omitted[] = self::menu_removed_entry( $menu_conflict, $entry_node, $run );
					continue;
				}
			}

			$is_anchor = self::is_anchor( $node );

			if ( $is_anchor && $anchor && ! self::is_known( $run, self::KIND_LINK_IN_LINK, $node, $anchor['node'] ) ) {
				$node['settings'] = self::strip_link( $node['settings'] );
				$omitted[] = self::link_removed_entry( $anchor, $entry_node, $type, $run );
				$is_anchor = false;
			}

			if ( $is_anchor && ! $anchor && isset( $run['touched'][ (string) ( $node['id'] ?? '' ) ] ) ) {
				$blocker = self::find_first_conflict_below( $node, $entry_node, $run );

				if ( $blocker ) {
					$node['settings'] = self::strip_link( $node['settings'] );
					$omitted[] = self::wrapping_link_removed_entry( $entry_node, $type, $blocker, $run );
					$is_anchor = false;
				}
			}

			$node['elements'] = self::sanitize_nodes(
				$node['elements'] ?? [],
				$anchor ?? ( $is_anchor ? $entry_node : null ),
				self::next_menu( $type, $entry_node, $menu ),
				$node_path,
				$run,
				$omitted
			);

			$clean[] = $node;
		}

		return $clean;
	}

	private static function find_first_conflict_below( array $node, array $entry_node, array $run ): ?array {
		$probe = [];
		$probe_run = $run;
		$probe_run['touched'] = [];

		self::sanitize_nodes( $node['elements'] ?? [], $entry_node, null, $entry_node['path'], $probe_run, $probe );

		return $probe[0] ?? null;
	}

	private static function find_menu_conflict( ?array $anchor, ?array $menu ): ?array {
		if ( $anchor ) {
			return [
				'kind' => self::KIND_MENU_IN_LINK,
				'container' => $anchor,
				'reason' => 'A Menu cannot be placed inside a link, because a Menu renders its own links.',
			];
		}

		if ( $menu ) {
			return [
				'kind' => self::KIND_MENU_IN_MENU,
				'container' => $menu,
				'reason' => 'A Menu cannot be placed inside another Menu (only inside a Submenu).',
			];
		}

		return null;
	}

	private static function is_known( array $run, string $kind, array $node, array $container ): bool {
		return isset( $run['baseline'][ self::violation_key( $kind, ( $run['label'] )( $node ), ( $run['label'] )( $container ) ) ] );
	}

	private static function describe( array $entry_node, array $run ): string {
		$label = ( $run['label'] )( $entry_node['node'] );

		return '' !== $label ? $label : sprintf( 'position %s', implode( '.', $entry_node['path'] ) );
	}

	private static function menu_removed_entry( array $conflict, array $entry_node, array $run ): array {
		$container = $conflict['container'];

		return [
			'code' => self::CODE_ELEMENT_REMOVED,
			'kind' => $conflict['kind'],
			'element_id' => self::describe( $entry_node, $run ),
			'element_type' => self::get_type( $entry_node['node'] ),
			'action' => self::ACTION_ELEMENT_REMOVED,
			'reason' => sprintf(
				'%1$s It sits inside <%2$s id="%3$s">, so the Menu and its content were left out.',
				$conflict['reason'],
				self::get_type( $container['node'] ),
				self::describe( $container, $run )
			),
			'conflicts_with' => self::describe( $container, $run ),
			'path' => $entry_node['path'],
		];
	}

	private static function link_removed_entry( array $anchor, array $entry_node, string $type, array $run ): array {
		return [
			'code' => self::CODE_LINK_REMOVED,
			'kind' => self::KIND_LINK_IN_LINK,
			'element_id' => self::describe( $entry_node, $run ),
			'element_type' => $type,
			'action' => self::ACTION_LINK_REMOVED,
			'reason' => sprintf(
				'A link cannot be placed inside another link. It sits inside <%1$s id="%2$s">, which is already a link, so the link was removed from this element and the outer link was kept. The element itself was kept.',
				self::get_type( $anchor['node'] ),
				self::describe( $anchor, $run )
			),
			'conflicts_with' => self::describe( $anchor, $run ),
			'path' => $entry_node['path'],
		];
	}

	private static function wrapping_link_removed_entry( array $entry_node, string $type, array $blocker, array $run ): array {
		return [
			'code' => self::CODE_LINK_REMOVED,
			'kind' => self::KIND_LINK_IN_LINK,
			'element_id' => self::describe( $entry_node, $run ),
			'element_type' => $type,
			'action' => self::ACTION_LINK_REMOVED,
			'reason' => sprintf(
				'This element already contains <%1$s id="%2$s">, which cannot sit inside a link. The new link was not applied, so the existing content stays untouched.',
				$blocker['element_type'],
				$blocker['element_id']
			),
			'conflicts_with' => $blocker['element_id'],
			'path' => $entry_node['path'],
		];
	}

	private static function context_from_ancestors( array $ancestors ): array {
		$anchor = null;
		$menu = null;

		foreach ( array_values( $ancestors ) as $position => $ancestor ) {
			if ( ! is_array( $ancestor ) ) {
				continue;
			}

			$entry = [
				'node' => $ancestor,
				'path' => [ $position ],
			];

			$anchor = $anchor ?? ( self::is_anchor( $ancestor ) ? $entry : null );
			$menu = self::next_menu( self::get_type( $ancestor ), $entry, $menu );
		}

		return [
			'anchor' => $anchor,
			'menu' => $menu,
		];
	}

	private static function next_menu( string $type, array $entry_node, ?array $menu ): ?array {
		if ( self::MENU_TYPE === $type ) {
			return $entry_node;
		}

		if ( self::SUBMENU_TYPE === $type ) {
			return null;
		}

		return $menu;
	}

	private static function violation_key( string $kind, string $element_label, string $container_label ): string {
		return $kind . '|' . $element_label . '|' . $container_label;
	}

	public static function get_type( array $node ): string {
		return (string) ( $node['widgetType'] ?? $node['elType'] ?? '' );
	}

	private static function is_anchor( array $node ): bool {
		$settings = $node['settings'] ?? [];

		if ( ! is_array( $settings ) ) {
			return false;
		}

		return self::has_link_destination( $settings['link'] ?? null ) || self::has_anchor_tag( $settings['tag'] ?? null );
	}

	private static function strip_link( $settings ): array {
		$settings = is_array( $settings ) ? $settings : [];

		if ( self::has_link_destination( $settings['link'] ?? null ) ) {
			unset( $settings['link'] );
		}

		if ( self::has_anchor_tag( $settings['tag'] ?? null ) ) {
			unset( $settings['tag'] );
		}

		return $settings;
	}

	private static function has_link_destination( $link ): bool {
		if ( ! is_array( $link ) ) {
			return false;
		}

		$value = $link['value'] ?? null;

		return is_array( $value ) && self::has_content( $value['destination'] ?? null );
	}

	private static function has_content( $prop ): bool {
		if ( is_array( $prop ) && array_key_exists( 'value', $prop ) ) {
			$prop = $prop['value'];
		}

		if ( is_string( $prop ) ) {
			return '' !== trim( $prop );
		}

		return ! empty( $prop ) || 0 === $prop;
	}

	private static function has_anchor_tag( $tag ): bool {
		$value = is_array( $tag ) ? ( $tag['value'] ?? null ) : $tag;

		return is_string( $value ) && self::ANCHOR_TAG === strtolower( trim( $value ) );
	}
}
