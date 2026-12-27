<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Toggle_Closed\Atomic_Menu_Toggle_Closed;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Toggle_Open\Atomic_Menu_Toggle_Open;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Pro Nav Menu → `e-menu` › `e-menu-items` › `e-menu-entry` › `e-menu-item` (link) › `e-paragraph`, plus the
 * `e-menu-toggle` for the collapsed layout.
 *
 * The legacy widget shows a WordPress menu; the atomic menu holds its items itself, so the top-level items of that
 * menu (or of the site's first menu, which legacy shows when none is picked) are copied in. A site without menus
 * gets a few sample items to edit.
 */
class Nav_Menu_Mapper extends Widget_Mapper_Base {
	const ITEMS = 'items';
	const ITEM = 'item';
	const TOGGLE = 'toggle';
	const SUBMENU = 'submenu';
	const SUB_ITEM = 'sub-item';

	const SUBMENU_TYPES = [ 'e-menu-submenu', 'e-menu-submenu-trigger', 'e-menu-submenu-trigger-closed', 'e-menu-submenu-trigger-open' ];
	const DEFAULT_INDICATOR = [
		'value' => 'fas fa-caret-down',
		'library' => 'fa-solid',
	];

	const SAMPLE_ITEMS = [ 'Home', 'About', 'Services', 'Contact' ];

	public function get_legacy_type(): string {
		return 'nav-menu';
	}

	protected function get_variable_routes(): array {
		return parent::get_variable_routes() + [
			'--e-nav-menu-horizontal-menu-item-margin' => false,
			'--nav-menu-icon-size' => [
				'target' => self::TOGGLE,
				'property' => 'font-size',
			],
			'--e-nav-menu-divider-content' => false,
			'--e-nav-menu-divider-style' => false,
			'--e-nav-menu-divider-width' => false,
			'--e-nav-menu-divider-height' => false,
			'--e-nav-menu-divider-color' => false,
			'--menu-height' => false,
		];
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-nav-menu .elementor-item' => self::base( self::ITEM ),
			' .elementor-nav-menu--main .elementor-item' => self::base( self::ITEM ),
			' .elementor-nav-menu--main .elementor-item:hover' => self::hover( self::ITEM ),
			' .elementor-nav-menu--main .elementor-item:focus' => false,
			' .elementor-menu-toggle' => self::base( self::TOGGLE ),
			' .elementor-menu-toggle:hover' => self::hover( self::TOGGLE ),
			' .elementor-menu-toggle:focus' => false,
			' div.elementor-menu-toggle' => self::base( self::TOGGLE ),
			' div.elementor-menu-toggle svg' => self::base( self::TOGGLE ),
			' div.elementor-menu-toggle:hover' => self::hover( self::TOGGLE ),
			' div.elementor-menu-toggle:hover svg' => self::hover( self::TOGGLE ),
			' div.elementor-menu-toggle:focus' => false,
			' div.elementor-menu-toggle:focus svg' => false,
			' .elementor-nav-menu--main:not(.elementor-nav-menu--layout-horizontal) .elementor-nav-menu > li:not(:last-child)' => false,
			// The legacy dropdown is both the sub-menu panel and the collapsed menu: its styles go to the atomic
			// sub-menu, and to the items at the collapse breakpoint.
			' .elementor-nav-menu--dropdown' => self::base( self::SUBMENU ),
			' .elementor-nav-menu--main .elementor-nav-menu--dropdown' => self::base( self::SUBMENU ),
			' .elementor-nav-menu__container.elementor-nav-menu--dropdown' => self::base( self::SUBMENU ),
			' .elementor-nav-menu--dropdown a' => self::base( self::SUB_ITEM ),
			' .elementor-nav-menu--dropdown .elementor-item' => self::base( self::SUB_ITEM ),
			' .elementor-nav-menu--dropdown .elementor-sub-item' => self::base( self::SUB_ITEM ),
			' .elementor-nav-menu--dropdown  .elementor-sub-item' => self::base( self::SUB_ITEM ),
			' .elementor-nav-menu--dropdown a:hover' => self::hover( self::SUB_ITEM ),
			' .elementor-nav-menu--dropdown a:focus' => false,
			' .elementor-nav-menu--dropdown a.highlighted' => false,
			' .elementor-nav-menu--dropdown li:first-child a' => false,
			' .elementor-nav-menu--dropdown li:last-child a' => false,
			' .elementor-nav-menu--dropdown li:not(:last-child)' => false,
			' .elementor-nav-menu--main > .elementor-nav-menu > li > .elementor-nav-menu--dropdown' => false,
			// Active and highlighted items, pointer animations and the sub-menu arrow's own offsets have no atomic counterpart.
			'~elementor-item-active|highlighted|e--pointer|:before|:after' => false,
			'~dropdown|sub-item|sub-menu|sub-arrow' => false,
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		if ( ! Conversion_Context::has_type( 'e-menu' ) ) {
			$context->note( 'The atomic menu is not enabled on this site' );
			return null;
		}

		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$collapse = [
			'mobile' => 'mobile',
			'tablet' => 'tablet',
			'none' => 'none',
		][ $settings['dropdown'] ?? 'tablet' ] ?? 'tablet';

		$this->lay_out( $router, $settings );
		$this->style_collapsed( $router, $collapse );

		$has_submenu = self::has_submenu_types();
		$indicator = Icon_Builder::svg_setting( $settings['submenu_icon'] ?? self::DEFAULT_INDICATOR );
		$entries = [];
		$left_out_children = false;

		foreach ( $this->menu_items( $settings, $context ) as [ $title, $url, $new_tab, $children ] ) {
			$text = $context->make_node( 'e-paragraph', [
				'paragraph' => $title,
				'tag' => 'span',
			] );
			$item = $context->make_node( 'e-menu-item', [
				'link' => self::link( [
					'url' => $url,
					'is_external' => $new_tab,
				] ),
			], $router->css( self::ITEM ), [ $text ] );

			$entry_children = [ $item ];
			$entry_settings = [];

			if ( ! empty( $children ) && $has_submenu ) {
				$entry_settings['submenu'] = true;
				$entry_children[] = $this->make_submenu_trigger( $router, $indicator, $context );
				$entry_children[] = $this->make_submenu( $router, $children, $context );
			} elseif ( ! empty( $children ) ) {
				$left_out_children = true;
			}

			$entries[] = Conversion_Context::named( $context->make_node( 'e-menu-entry', $entry_settings, '', $entry_children ), $title, sprintf( 'Item %d', count( $entries ) + 1 ) );
		}

		if ( $left_out_children ) {
			$context->note( 'Sub-menu items were left out' );
		}

		// The slots' default icons, built here: `hydrateDefaultChildren` is an editor flag that the template data
		// loses on its way through `get_elements_raw_data()`.
		$toggle = $context->make_node( 'e-menu-toggle', [], $router->css( self::TOGGLE ), [
			$context->make_node( 'e-menu-toggle-closed', [], '', [ self::toggle_icon( Atomic_Menu_Toggle_Closed::class, $context ) ] ),
			$context->make_node( 'e-menu-toggle-open', [], '', [ self::toggle_icon( Atomic_Menu_Toggle_Open::class, $context ) ] ),
		] );

		$children = [
			$context->make_node( 'e-menu-items', [], $router->css( self::ITEMS ), $entries ),
			$toggle,
		];

		return [
			$context->make_node(
				'e-menu',
				[ 'collapse-breakpoint' => $collapse ],
				$router->css( self::ROOT ),
				$children,
				$node['id'] ?? null
			),
		];
	}

	private static function toggle_icon( string $slot_class, Conversion_Context $context ): array {
		return $context->make_node( 'e-svg', [
			'svg' => Icon_Builder::svg_setting( [
				'value' => $slot_class::DEFAULT_ICON,
				'library' => $slot_class::DEFAULT_ICON_LIBRARY,
			] ),
		] );
	}

	private static function has_submenu_types(): bool {
		foreach ( self::SUBMENU_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * The trigger shows the legacy sub-menu indicator, closed and open alike.
	 */
	private function make_submenu_trigger( Style_Router $router, ?array $indicator, Conversion_Context $context ): array {
		$layers = [];

		foreach ( [ 'e-menu-submenu-trigger-closed', 'e-menu-submenu-trigger-open' ] as $layer ) {
			$layers[] = $context->make_node( $layer, [], '', $indicator ? [ $context->make_node( 'e-svg', [ 'svg' => $indicator ] ) ] : [] );
		}

		return $context->make_node( 'e-menu-submenu-trigger', [ 'show-indicator' => null !== $indicator ], '', $layers );
	}

	/**
	 * The legacy dropdown panel: items flush with each other, as its stylesheet draws them.
	 *
	 * @param Style_Router                                     $router
	 * @param array<int, array{0: string, 1: string, 2: bool}> $children
	 * @param Conversion_Context                               $context
	 */
	private function make_submenu( Style_Router $router, array $children, Conversion_Context $context ): array {
		$router->add_default( self::SUBMENU, 'padding', '0px' );
		$router->add_default( self::SUBMENU, 'gap', '0px' );
		$router->add_default( self::SUB_ITEM, 'padding', '13px 20px' );

		$items = [];

		foreach ( $children as $index => [ $title, $url, $new_tab ] ) {
			$items[] = Conversion_Context::named( $context->make_node( 'e-paragraph', [
				'paragraph' => $title,
				'link' => self::link( [
					'url' => $url,
					'is_external' => $new_tab,
				] ),
			], $router->css( self::SUB_ITEM ) ), $title, sprintf( 'Sub-menu item %d', $index + 1 ) );
		}

		return $context->make_node( 'e-menu-submenu', [], $router->css( self::SUBMENU ), $items );
	}

	/**
	 * Below the collapse breakpoint the legacy dropdown styles paint the collapsed menu: the panel's on the items
	 * list, the links' on each item. States are desktop-only in the router, so the hover is left to the items'.
	 */
	private function style_collapsed( Style_Router $router, string $collapse ): void {
		if ( ! in_array( $collapse, [ 'tablet', 'mobile' ], true ) ) {
			return;
		}

		foreach ( [
			self::SUBMENU => self::ITEMS,
			self::SUB_ITEM => self::ITEM,
		] as $from => $to ) {
			$desktop = $router->get_target( $from )[ Legacy_Css_Collector::DESKTOP ] ?? [];

			foreach ( $desktop[''] ?? [] as $property => $value ) {
				$router->set( $to, $property, $value, $collapse );
			}
		}
	}

	/**
	 * @return array<int, array{0: string, 1: string, 2: bool, 3: array}> title, url, opens in a new tab, children
	 *                                                                    (every descendant, as title, url, new tab).
	 */
	private function menu_items( array $settings, Conversion_Context $context ): array {
		$menu = ! empty( $settings['menu'] ) ? wp_get_nav_menu_object( $settings['menu'] ) : null;

		if ( ! $menu ) {
			$menus = wp_get_nav_menus();
			$menu = $menus[0] ?? null;
		}

		if ( ! $menu ) {
			$context->note( 'This site has no WordPress menu, so the menu got sample items to edit' );

			return array_map( fn( $title ) => [ $title, '#', false, [] ], self::SAMPLE_ITEMS );
		}

		$menu_items = wp_get_nav_menu_items( $menu );
		$menu_items = $menu_items ? $menu_items : [];
		$parents = [];

		foreach ( $menu_items as $item ) {
			$parents[ (int) $item->ID ] = (int) $item->menu_item_parent;
		}

		// The atomic sub-menu is one level: a deeper item goes under its top-level ancestor. A parent chain that
		// loops back on itself (corrupt menu data) stops at the first repeated item.
		$top_level_of = function ( int $id ) use ( $parents ): int {
			$seen = [ $id => true ];

			while ( ! empty( $parents[ $id ] ) && isset( $parents[ $parents[ $id ] ] ) && ! isset( $seen[ $parents[ $id ] ] ) ) {
				$id = $parents[ $id ];
				$seen[ $id ] = true;
			}

			return $id;
		};

		$entry_of = function ( $item ): array {
			$target = (string) ( $item->target ?? '' );

			return [ (string) $item->title, (string) $item->url, '_blank' === $target ];
		};
		$items = [];
		$deeper = false;

		// Top-level items first, whatever the order WordPress returns; an item whose parent is gone is top-level,
		// as the WordPress menu walker shows it.
		foreach ( $menu_items as $item ) {
			if ( empty( $item->menu_item_parent ) || ! isset( $parents[ (int) $item->menu_item_parent ] ) ) {
				$items[ (int) $item->ID ] = array_merge( $entry_of( $item ), [ [] ] );
			}
		}

		foreach ( $menu_items as $item ) {
			if ( isset( $items[ (int) $item->ID ] ) ) {
				continue;
			}

			$top = $top_level_of( (int) $item->ID );

			if ( ! isset( $items[ $top ] ) ) {
				// No top-level ancestor: the item is part of a parent loop, so it is shown at the top level.
				$items[ (int) $item->ID ] = array_merge( $entry_of( $item ), [ [] ] );
				continue;
			}

			$deeper = $deeper || $top !== (int) $item->menu_item_parent;
			$items[ $top ][3][] = $entry_of( $item );
		}

		if ( $deeper ) {
			$context->note( 'Sub-menu items deeper than one level moved up a level' );
		}

		return array_values( $items );
	}

	private function lay_out( Style_Router $router, array $settings ): void {
		$is_vertical = 'vertical' === ( $settings['layout'] ?? 'horizontal' );
		$router->set( self::ITEMS, 'flex-direction', $is_vertical ? 'column' : 'row' );

		$space = $settings['menu_space_between'] ?? null;

		if ( is_array( $space ) && '' !== ( $space['size'] ?? '' ) ) {
			$router->set( self::ITEMS, 'gap', $space['size'] . ( $space['unit'] ?? 'px' ) );
		}

		foreach ( [
			Legacy_Css_Collector::DESKTOP => '',
			'tablet' => '_tablet',
			'mobile' => '_mobile',
		] as $breakpoint => $suffix ) {
			$align = $settings[ 'align_items' . $suffix ] ?? null;

			if ( ! $align ) {
				continue;
			}

			$router->set( self::ITEMS, $is_vertical ? 'align-items' : 'justify-content', [
				'left' => 'flex-start',
				'start' => 'flex-start',
				'center' => 'center',
				'right' => 'flex-end',
				'end' => 'flex-end',
				'justify' => 'space-between',
			][ $align ] ?? 'flex-start', $breakpoint );
		}

		// The legacy color controls also paint `fill` for the icons; the atomic color covers both.
		foreach ( [ self::ITEM, self::TOGGLE, self::SUB_ITEM, self::SUBMENU, self::ITEMS ] as $target ) {
			$router->rewrite( $target, 'fill', fn() => [] );
		}
		$router->rewrite( self::TOGGLE, 'margin-left', fn() => [] );
	}
}
