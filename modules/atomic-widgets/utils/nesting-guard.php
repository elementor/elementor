<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Nesting_Guard {

	const ERROR_CODE = 'elementor_invalid_nesting';

	const MENU_TYPE = 'e-menu';
	const SUBMENU_TYPE = 'e-menu-submenu';
	const ANCHOR_TAG = 'a';

	/**
	 * @return string[]
	 */
	public static function collect_errors( array $tree ): array {
		$errors = [];

		self::walk( $tree, null, null, $errors );

		return $errors;
	}

	/**
	 * @return string[] Errors present in the tree after a change that were not there before it.
	 */
	public static function collect_new_errors( array $tree_before, array $tree_after ): array {
		return array_values( array_diff(
			self::collect_errors( $tree_after ),
			self::collect_errors( $tree_before )
		) );
	}

	/**
	 * @return string[] Errors that inserting the subtrees under the parent would introduce.
	 */
	public static function collect_insertion_errors( array $document_tree, string $parent_id, array $subtrees ): array {
		$ancestors = self::find_ancestor_chain( $document_tree, $parent_id );

		if ( empty( $ancestors ) ) {
			return self::collect_errors( $subtrees );
		}

		return self::collect_new_errors(
			self::nest_in_chain( $ancestors, [] ),
			self::nest_in_chain( $ancestors, $subtrees )
		);
	}

	public static function to_wp_error( array $errors ): ?\WP_Error {
		if ( empty( $errors ) ) {
			return null;
		}

		return new \WP_Error(
			self::ERROR_CODE,
			implode( ' ', $errors ),
			[ 'status' => \WP_Http::BAD_REQUEST ]
		);
	}

	private static function find_ancestor_chain( array $nodes, string $target_id, array $chain = [] ): array {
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

	private static function nest_in_chain( array $chain, array $leaf_children ): array {
		$children = $leaf_children;

		foreach ( array_reverse( $chain ) as $ancestor ) {
			$ancestor['elements'] = $children;
			$children = [ $ancestor ];
		}

		return $children;
	}

	private static function walk( array $nodes, ?array $anchor, ?array $menu, array &$errors ): void {
		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$type = self::get_type( $node );
			$id = (string) ( $node['id'] ?? '' );

			if ( self::MENU_TYPE === $type ) {
				self::collect_menu_errors( $node, $anchor, $menu, $errors );
			}

			$is_anchor = self::is_anchor( $node );

			if ( $is_anchor && $anchor ) {
				$errors[] = sprintf( '<%1$s id="%2$s"> is a link inside <%3$s id="%4$s">, which is also a link. A link cannot be placed inside another link.', $type, $id, self::get_type( $anchor ), $anchor['id'] ?? '' );
			}

			$next_anchor = $anchor ?? ( $is_anchor ? $node : null );
			$next_menu = self::next_menu( $type, $node, $menu );

			self::walk( $node['elements'] ?? [], $next_anchor, $next_menu, $errors );
		}
	}

	private static function collect_menu_errors( array $menu_node, ?array $anchor, ?array $menu, array &$errors ): void {
		$id = (string) ( $menu_node['id'] ?? '' );

		if ( $anchor ) {
			$errors[] = sprintf( '<e-menu id="%1$s"> cannot be placed inside a link (<%2$s id="%3$s">).', $id, self::get_type( $anchor ), $anchor['id'] ?? '' );
		}

		if ( $menu ) {
			$errors[] = sprintf( '<e-menu id="%1$s"> cannot be placed inside another <e-menu> (id="%2$s"). A Menu is allowed inside a Submenu.', $id, $menu['id'] ?? '' );
		}
	}

	private static function next_menu( string $type, array $node, ?array $menu ): ?array {
		if ( self::MENU_TYPE === $type ) {
			return $node;
		}

		if ( self::SUBMENU_TYPE === $type ) {
			return null;
		}

		return $menu;
	}

	private static function get_type( array $node ): string {
		return (string) ( $node['widgetType'] ?? $node['elType'] ?? '' );
	}

	private static function is_anchor( array $node ): bool {
		$settings = $node['settings'] ?? [];

		if ( ! is_array( $settings ) ) {
			return false;
		}

		return self::has_link_destination( $settings['link'] ?? null ) || self::has_anchor_tag( $settings['tag'] ?? null );
	}

	private static function has_link_destination( $link ): bool {
		if ( ! is_array( $link ) ) {
			return false;
		}

		$value = $link['value'] ?? null;

		return is_array( $value ) && ! empty( $value['destination'] );
	}

	private static function has_anchor_tag( $tag ): bool {
		$value = is_array( $tag ) ? ( $tag['value'] ?? null ) : $tag;

		return self::ANCHOR_TAG === $value;
	}
}
