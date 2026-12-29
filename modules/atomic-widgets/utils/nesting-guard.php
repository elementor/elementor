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
	const COMPONENT_ELEMENTS_FILTER = 'elementor/atomic-widgets/nesting-guard/component-elements';
	const MAX_COMPONENT_DEPTH = 32;
	const MAX_INSPECT_NODES = 10000;

	/**
	 * Removes whatever breaks link/Menu nesting rules and reports what it left out and why.
	 *
	 * - A link nested in another link loses its link (the element stays, the outer link wins).
	 * - A Menu nested in a link or in another Menu is removed (a Menu is allowed inside a Submenu).
	 * - When a touched element would wrap existing links or Menus, its own link is dropped instead,
	 *   so an edit never damages elements it did not touch.
	 * - When an outer link wraps a component whose resolved tree contains a Menu or link,
	 *   the outer link is dropped so the component instance stays intact.
	 *
	 * @param array         $nodes              Element tree (or subtrees) to sanitize.
	 * @param array         $ancestors          Ancestor chain, outermost first, that the nodes are placed under and cannot be changed.
	 * @param string[]      $baseline           Violation keys that already exist and must be left alone (see collect_violation_keys()).
	 * @param callable|null $labeler            Optional fn( array $node ): string naming an element in the report, defaults to its id.
	 * @param string[]      $touched            Ids of elements the operation changed; their own link is dropped before anything inside them.
	 * @param callable|null $component_resolver Optional fn( array $node ): ?array{id?: int|string, elements: array} resolving component instances.
	 *
	 * @return array{nodes: array, omitted: array<array{code: string, kind: string, element_id: string, element_type: string, action: string, reason: string, conflicts_with: string, path: int[]}>}
	 */
	public static function sanitize( array $nodes, array $ancestors = [], array $baseline = [], ?callable $labeler = null, array $touched = [], ?callable $component_resolver = null ): array {
		return self::run_sanitize( $nodes, $ancestors, $baseline, $labeler, $touched, $component_resolver, false );
	}

	/**
	 * @param array         $tree               Element tree to inspect.
	 * @param callable|null $component_resolver Optional component resolver callback.
	 *
	 * @return string[] Keys identifying each violation currently present in the tree.
	 */
	public static function collect_violation_keys( array $tree, ?callable $component_resolver = null ): array {
		$result = self::run_sanitize( $tree, [], [], null, [], $component_resolver, true );

		return array_map(
			fn( $entry ) => self::violation_key( $entry['kind'], $entry['element_id'], $entry['conflicts_with'] ),
			$result['omitted']
		);
	}

	/**
	 * Inspects an element tree (resolving nested component instances with cycle protection
	 * and instance overrides) and reports whether it contains a Menu or a link.
	 *
	 * @param array         $nodes              Element tree to inspect.
	 * @param callable|null $component_resolver Optional component resolver callback.
	 * @param array         $overrides          Resolved override map (`override_key => value`).
	 * @param array         $visited_components Component IDs already on the current recursion stack.
	 *
	 * @return array{has_menu: bool, has_menu_outside_submenus: bool, has_link: bool}
	 */
	public static function inspect_elements( array $nodes, ?callable $component_resolver = null, array $overrides = [], array $visited_components = [], array &$memo = [] ): array {
		$flags = [
			'has_menu' => false,
			'has_menu_outside_submenus' => false,
			'has_link' => false,
		];
		$budget = self::MAX_INSPECT_NODES;
		$truncated = false;

		self::walk_inspect(
			$nodes,
			$component_resolver ?? self::default_component_resolver(),
			$overrides,
			$visited_components,
			false,
			$flags,
			$memo,
			0,
			$budget,
			$truncated
		);

		return $flags;
	}

	private static function run_sanitize( array $nodes, array $ancestors, array $baseline, ?callable $labeler, array $touched, ?callable $component_resolver, bool $collect_all_component_conflicts ): array {
		$run = [
			'label' => $labeler ?? fn( array $node ) => (string) ( $node['id'] ?? '' ),
			'baseline' => array_flip( $baseline ),
			'touched' => array_flip( $touched ),
			'component_resolver' => self::cached_component_resolver( $component_resolver ?? self::default_component_resolver() ),
			'collect_all_component_conflicts' => $collect_all_component_conflicts,
		];
		$context = self::context_from_ancestors( $ancestors );
		$omitted = [];

		$clean = self::sanitize_nodes( $nodes, $context['anchor'], $context['menu'], [], $run, $omitted );

		return [
			'nodes' => $clean,
			'omitted' => $omitted,
		];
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

			if ( $anchor || $menu ) {
				$resolved_component = self::resolve_component( $node, $run['component_resolver'] );

				if ( null !== $resolved_component ) {
					$flags = self::inspect_component_node( $node, $resolved_component, $run['component_resolver'] );

					if ( $anchor && ( $flags['has_menu'] || $flags['has_link'] ) ) {
						$kind = $flags['has_menu'] ? self::KIND_MENU_IN_LINK : self::KIND_LINK_IN_LINK;

						if ( ! self::is_known( $run, $kind, $node, $anchor['node'] ) && ! self::is_known( $run, $kind, $anchor['node'], $node ) ) {
							$reason = $flags['has_menu']
								? 'A component containing a Menu cannot be placed inside a link, because a Menu renders its own links.'
								: 'A component containing a link cannot be placed inside another link.';
							$omitted[] = self::menu_removed_entry( [
								'kind' => $kind,
								'container' => $anchor,
								'reason' => $reason,
							], $entry_node, $run );
							continue;
						}
					}

					if ( $menu && $flags['has_menu_outside_submenus'] ) {
						if ( ! self::is_known( $run, self::KIND_MENU_IN_MENU, $node, $menu['node'] ) ) {
							$omitted[] = self::menu_removed_entry( [
								'kind' => self::KIND_MENU_IN_MENU,
								'container' => $menu,
								'reason' => 'A Menu cannot be placed inside another Menu (only inside a Submenu).',
							], $entry_node, $run );
							continue;
						}
					}
				}
			}

			$is_anchor = self::is_anchor( $node );

			if ( $is_anchor && $anchor && ! self::is_known( $run, self::KIND_LINK_IN_LINK, $node, $anchor['node'] ) ) {
				$node['settings'] = self::strip_link( $node['settings'] );
				$omitted[] = self::link_removed_entry( $anchor, $entry_node, $type, $run );
				$is_anchor = false;
			}

			if ( $is_anchor && ! $anchor ) {
				$component_conflicts = self::find_component_link_conflicts( $node['elements'] ?? [], $node, $node_path, $run );

				if ( ! empty( $component_conflicts ) ) {
					$node['settings'] = self::strip_link( $node['settings'] );

					if ( $run['collect_all_component_conflicts'] ) {
						foreach ( $component_conflicts as $conflict ) {
							$omitted[] = self::wrapping_link_removed_entry( $entry_node, $type, $conflict['blocker'], $run, $conflict['kind'] );
						}
					} else {
						$omitted[] = self::wrapping_link_removed_entry( $entry_node, $type, $component_conflicts[0]['blocker'], $run, $component_conflicts[0]['kind'] );
					}

					$is_anchor = false;
				}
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

	private static function wrapping_link_removed_entry( array $entry_node, string $type, array $blocker, array $run, string $kind = self::KIND_LINK_IN_LINK ): array {
		return [
			'code' => self::CODE_LINK_REMOVED,
			'kind' => $kind,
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

	private static function default_component_resolver(): callable {
		return static function ( array $node ): ?array {
			if ( ! function_exists( 'apply_filters' ) ) {
				return null;
			}

			$resolved = apply_filters( self::COMPONENT_ELEMENTS_FILTER, null, $node );

			return is_array( $resolved ) && isset( $resolved['elements'] ) && is_array( $resolved['elements'] )
				? $resolved
				: null;
		};
	}

	private static function cached_component_resolver( callable $resolver ): callable {
		$cache = [];

		return static function ( array $node ) use ( $resolver, &$cache ): ?array {
			$component_id = $node['settings']['component_instance']['value']['component_id']['value'] ?? null;

			if ( ! is_int( $component_id ) && ! is_string( $component_id ) ) {
				return $resolver( $node );
			}

			if ( ! array_key_exists( $component_id, $cache ) ) {
				$cache[ $component_id ] = $resolver( $node );
			}

			return $cache[ $component_id ];
		};
	}

	private static function resolve_component( array $node, callable $component_resolver ): ?array {
		$resolved = $component_resolver( $node );

		if ( ! is_array( $resolved ) || ! isset( $resolved['elements'] ) || ! is_array( $resolved['elements'] ) ) {
			return null;
		}

		return $resolved;
	}

	private static function inspect_component_node( array $node, array $resolved_component, callable $component_resolver ): array {
		$visited = array_key_exists( 'id', $resolved_component ) && null !== $resolved_component['id']
			? [ $resolved_component['id'] ]
			: [];
		$overrides = self::resolve_instance_overrides( $node, [] );

		return self::inspect_elements( $resolved_component['elements'], $component_resolver, $overrides, $visited );
	}

	private static function find_component_link_conflicts( array $nodes, array $outer_node, array $path, array $run ): array {
		$conflicts = [];

		foreach ( $nodes as $index => $child ) {
			if ( ! is_array( $child ) ) {
				continue;
			}

			$child_path = array_merge( $path, [ $index ] );
			$resolved = self::resolve_component( $child, $run['component_resolver'] );

			if ( null !== $resolved ) {
				$flags = self::inspect_component_node( $child, $resolved, $run['component_resolver'] );

				if ( $flags['has_menu'] || $flags['has_link'] ) {
					$kind = $flags['has_menu'] ? self::KIND_MENU_IN_LINK : self::KIND_LINK_IN_LINK;

					if ( ! self::is_known( $run, $kind, $outer_node, $child ) ) {
						$child_entry = [
							'node' => $child,
							'path' => $child_path,
						];
						$conflicts[] = [
							'kind' => $kind,
							'blocker' => [
								'element_id' => self::describe( $child_entry, $run ),
								'element_type' => self::get_type( $child ),
							],
						];

						if ( ! $run['collect_all_component_conflicts'] ) {
							return $conflicts;
						}
					}
				}
			}

			if ( ! empty( $child['elements'] ) && is_array( $child['elements'] ) ) {
				$nested = self::find_component_link_conflicts( $child['elements'], $outer_node, $child_path, $run );

				if ( ! empty( $nested ) ) {
					$conflicts = array_merge( $conflicts, $nested );

					if ( ! $run['collect_all_component_conflicts'] ) {
						return $conflicts;
					}
				}
			}
		}

		return $conflicts;
	}

	private static function walk_inspect( array $nodes, callable $component_resolver, array $overrides, array $visited_components, bool $in_submenu, array &$flags, array &$memo, int $depth, int &$budget, bool &$truncated ): void {
		foreach ( $nodes as $node ) {
			if ( $budget <= 0 ) {
				$truncated = true;
				return;
			}

			if ( ! is_array( $node ) ) {
				continue;
			}

			--$budget;

			$type = self::get_type( $node );

			if ( self::MENU_TYPE === $type ) {
				$flags['has_menu'] = true;

				if ( ! $in_submenu ) {
					$flags['has_menu_outside_submenus'] = true;
				}
			}

			if ( ! $flags['has_link'] && self::is_anchor_with_overrides( $node, $overrides ) ) {
				$flags['has_link'] = true;
			}

			$resolved = self::resolve_component( $node, $component_resolver );

			if ( null !== $resolved ) {
				if ( $depth >= self::MAX_COMPONENT_DEPTH ) {
					$truncated = true;
				} else {
					$component_id = $resolved['id'] ?? null;
					$already_visited = null !== $component_id && in_array( $component_id, $visited_components, true );

					if ( $already_visited ) {
						$truncated = true;
					} else {
						$next_visited = null !== $component_id
							? array_merge( $visited_components, [ $component_id ] )
							: $visited_components;
						$next_overrides = self::resolve_instance_overrides( $node, $overrides );
						$memo_key = null !== $component_id && empty( $next_overrides )
							? (string) $component_id . '|' . ( $in_submenu ? '1' : '0' )
							: null;

						if ( null !== $memo_key && isset( $memo[ $memo_key ] ) ) {
							$cached = $memo[ $memo_key ];
							$flags['has_menu'] = $flags['has_menu'] || $cached['has_menu'];
							$flags['has_menu_outside_submenus'] = $flags['has_menu_outside_submenus'] || $cached['has_menu_outside_submenus'];
							$flags['has_link'] = $flags['has_link'] || $cached['has_link'];
						} else {
							$sub_flags = [
								'has_menu' => false,
								'has_menu_outside_submenus' => false,
								'has_link' => false,
							];
							$sub_truncated = false;

							self::walk_inspect(
								$resolved['elements'],
								$component_resolver,
								$next_overrides,
								$next_visited,
								$in_submenu,
								$sub_flags,
								$memo,
								$depth + 1,
								$budget,
								$sub_truncated
							);

							$truncated = $truncated || $sub_truncated;

							if ( null !== $memo_key && ! $sub_truncated ) {
								$memo[ $memo_key ] = $sub_flags;
							}

							$flags['has_menu'] = $flags['has_menu'] || $sub_flags['has_menu'];
							$flags['has_menu_outside_submenus'] = $flags['has_menu_outside_submenus'] || $sub_flags['has_menu_outside_submenus'];
							$flags['has_link'] = $flags['has_link'] || $sub_flags['has_link'];
						}
					}
				}
			}

			if ( $flags['has_menu'] && $flags['has_menu_outside_submenus'] && $flags['has_link'] ) {
				return;
			}

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$next_in_submenu = $in_submenu || self::SUBMENU_TYPE === $type;

				self::walk_inspect(
					$node['elements'],
					$component_resolver,
					$overrides,
					$visited_components,
					$next_in_submenu,
					$flags,
					$memo,
					$depth,
					$budget,
					$truncated
				);
			}

			if ( $flags['has_menu'] && $flags['has_menu_outside_submenus'] && $flags['has_link'] ) {
				return;
			}
		}
	}

	private static function is_anchor_with_overrides( array $node, array $overrides ): bool {
		$settings = $node['settings'] ?? [];

		if ( ! is_array( $settings ) ) {
			return false;
		}

		$link = self::unwrap_overridable( $settings['link'] ?? null, $overrides );
		$tag = self::unwrap_overridable( $settings['tag'] ?? null, $overrides );

		return self::has_link_destination( $link ) || self::has_anchor_tag( $tag );
	}

	private static function unwrap_overridable( $prop, array $overrides ) {
		if ( ! is_array( $prop ) || 'overridable' !== ( $prop['$$type'] ?? null ) ) {
			return $prop;
		}

		$value = $prop['value'] ?? null;

		if ( ! is_array( $value ) ) {
			return null;
		}

		$key = $value['override_key'] ?? null;

		if ( is_string( $key ) && array_key_exists( $key, $overrides ) ) {
			return $overrides[ $key ];
		}

		return $value['origin_value'] ?? null;
	}

	private static function resolve_instance_overrides( array $node, array $parent_overrides ): array {
		$raw = $node['settings']['component_instance']['value']['overrides']['value'] ?? null;

		if ( ! is_array( $raw ) ) {
			return [];
		}

		$resolved = [];

		foreach ( $raw as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}

			$item_type = $item['$$type'] ?? null;
			$item_value = $item['value'] ?? null;

			if ( ! is_array( $item_value ) ) {
				continue;
			}

			if ( 'override' === $item_type ) {
				$key = $item_value['override_key'] ?? null;

				if ( is_string( $key ) && '' !== $key ) {
					$resolved[ $key ] = $item_value['override_value'] ?? null;
				}

				continue;
			}

			if ( 'overridable' === $item_type ) {
				$outer_key = $item_value['override_key'] ?? null;
				$origin = $item_value['origin_value'] ?? null;

				if ( is_array( $origin ) && 'override' === ( $origin['$$type'] ?? null ) && is_array( $origin['value'] ?? null ) ) {
					$inner_key = $origin['value']['override_key'] ?? null;

					if ( is_string( $inner_key ) && '' !== $inner_key ) {
						$resolved[ $inner_key ] = ( is_string( $outer_key ) && array_key_exists( $outer_key, $parent_overrides ) )
							? $parent_overrides[ $outer_key ]
							: ( $origin['value']['override_value'] ?? null );
					}
				}
			}
		}

		return $resolved;
	}
}
