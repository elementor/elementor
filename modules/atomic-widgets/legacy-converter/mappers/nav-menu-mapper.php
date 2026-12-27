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
	const LEFT_OUT = 'left-out';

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
			// Active and highlighted items, pointer animations, the dropdown and sub-menus have no atomic counterpart.
			'~elementor-item-active|highlighted|e--pointer|:before|:after' => false,
			'~dropdown|sub-item|sub-menu' => self::base( self::LEFT_OUT ),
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

		if ( $router->get_target( self::LEFT_OUT ) ) {
			$context->note( 'The dropdown (collapsed menu) styles were left out' );
			$router->remove_target( self::LEFT_OUT );
		}

		$this->lay_out( $router, $settings );

		$entries = [];

		foreach ( $this->menu_items( $settings, $context ) as [ $title, $url, $new_tab ] ) {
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

			$entries[] = Conversion_Context::named( $context->make_node( 'e-menu-entry', [], '', [ $item ] ), $title, sprintf( 'Item %d', count( $entries ) + 1 ) );
		}

		// The slots' default icons, built here: `hydrateDefaultChildren` is an editor flag that the template data
		// loses on its way through `get_elements_raw_data()`.
		$toggle = $context->make_node( 'e-menu-toggle', [], $router->css( self::TOGGLE ), [
			$context->make_node( 'e-menu-toggle-closed', [], '', [ self::toggle_icon( Atomic_Menu_Toggle_Closed::class, $context ) ] ),
			$context->make_node( 'e-menu-toggle-open', [], '', [ self::toggle_icon( Atomic_Menu_Toggle_Open::class, $context ) ] ),
		] );

		$collapse = [
			'mobile' => 'mobile',
			'tablet' => 'tablet',
			'none' => 'none',
		][ $settings['dropdown'] ?? 'tablet' ] ?? 'tablet';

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

	/**
	 * @return array<int, array{0: string, 1: string, 2: bool}> title, url, opens in a new tab.
	 */
	private function menu_items( array $settings, Conversion_Context $context ): array {
		$menu = ! empty( $settings['menu'] ) ? wp_get_nav_menu_object( $settings['menu'] ) : null;

		if ( ! $menu ) {
			$menus = wp_get_nav_menus();
			$menu = $menus[0] ?? null;
		}

		if ( ! $menu ) {
			$context->note( 'This site has no WordPress menu, so the menu got sample items to edit' );

			return array_map( fn( $title ) => [ $title, '#', false ], self::SAMPLE_ITEMS );
		}

		$items = [];
		$has_children = false;

		$menu_items = wp_get_nav_menu_items( $menu );

		foreach ( $menu_items ? $menu_items : [] as $item ) {
			if ( ! empty( $item->menu_item_parent ) ) {
				$has_children = true;
				continue;
			}

			$new_tab = '_blank' === (string) ( $item->target ?? '' );
			$items[] = [ (string) $item->title, (string) $item->url, $new_tab ];
		}

		if ( $has_children ) {
			$context->note( 'Sub-menu items were left out' );
		}

		return $items;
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

		$router->rewrite( self::ITEM, 'fill', fn() => [] );
		$router->rewrite( self::TOGGLE, 'fill', fn() => [] );
		$router->rewrite( self::TOGGLE, 'margin-left', fn() => [] );
	}
}
