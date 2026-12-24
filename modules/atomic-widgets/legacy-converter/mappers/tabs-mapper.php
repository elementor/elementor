<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Tabs → `e-tabs` › `e-tabs-menu` (one `e-tab` › `e-paragraph` per tab) + `e-tabs-content-area` (one `e-tab-content`
 * per tab with the rich text as atomic blocks). The first tab is the open one, as in legacy.
 *
 * Legacy draws the active title with the content's border around it; the atomic tab has a `selected` state, which
 * gets the active colors. On mobile legacy turns into stacked title/content pairs; the atomic menu wraps instead.
 */
class Tabs_Mapper extends Widget_Mapper_Base {
	const MENU = 'menu';
	const TAB = 'tab';
	const TAB_ACTIVE = 'tab-active';
	const AREA = 'area';
	const CONTENT = 'content';

	const DEFAULT_BORDER = '#d5d8dc';

	public function get_legacy_type(): string {
		return 'tabs';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-tabs' => self::base(),
			' .elementor-tabs-wrapper' => self::base( self::MENU ),
			' .elementor-tab-title' => self::base( self::TAB ),
			' .elementor-tab-title a' => self::base( self::TAB ),
			' .elementor-tab-desktop-title' => self::base( self::TAB ),
			' .elementor-tab-title:before' => false,
			' .elementor-tab-title:after' => false,
			' .elementor-tab-desktop-title.elementor-active' => self::base( self::TAB_ACTIVE ),
			' .elementor-tab-title.elementor-active' => self::base( self::TAB_ACTIVE ),
			' .elementor-tab-title.elementor-active a' => self::base( self::TAB_ACTIVE ),
			// The mobile titles repeat the desktop ones in the stacked layout, which the atomic tabs don't have.
			' .elementor-tab-mobile-title' => false,
			' .elementor-tab-content' => self::base( self::CONTENT ),
			' .elementor-tabs-content-wrapper' => self::base( self::AREA ),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$tabs = is_array( $settings['tabs'] ?? null ) ? array_values( $settings['tabs'] ) : [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router || empty( $tabs ) ) {
			return null;
		}

		$vertical = 'vertical' === ( $settings['type'] ?? 'horizontal' );
		$align = (string) ( $settings[ $vertical ? 'tabs_align_vertical' : 'tabs_align_horizontal' ] ?? '' );

		$this->add_legacy_defaults( $router, $vertical, $align );

		$selected = $router->css( self::TAB_ACTIVE );
		$router->remove_target( self::TAB_ACTIVE );

		$menu_tabs = [];
		$panels = [];

		foreach ( $tabs as $index => $tab ) {
			$title = (string) ( $tab['tab_title'] ?? '' );

			$tab_node = $context->make_node( 'e-tab', [], $router->css( self::TAB ), [
				$context->make_node( 'e-paragraph', [
					'paragraph' => $title,
					'tag' => 'span',
				] ),
			] );

			if ( '' !== $selected ) {
				Carousel_Builder::add_selected_variant( $context, $tab_node, $selected );
			}

			$menu_tabs[] = Conversion_Context::named( $tab_node, $title, sprintf( 'Tab %d trigger', $index + 1 ) );

			$panels[] = Conversion_Context::named(
				$context->make_node(
					'e-tab-content',
					[],
					$router->css( self::CONTENT ),
					Text_Editor_Mapper::html_to_nodes( (string) ( $tab['tab_content'] ?? '' ), $context )
				),
				'' !== trim( wp_strip_all_tags( $title ) ) ? $title . ' content' : '',
				sprintf( 'Tab %d content', $index + 1 )
			);
		}

		return [
			$context->make_node( 'e-tabs', [ 'default-active-tab' => 0 ], $router->css( self::ROOT ), [
				Conversion_Context::named( $context->make_node( 'e-tabs-menu', [], $router->css( self::MENU ), $menu_tabs ), 'Tabs menu' ),
				Conversion_Context::named( $context->make_node( 'e-tabs-content-area', [], $router->css( self::AREA ), $panels ), 'Content area' ),
			], $node['id'] ?? null ),
		];
	}

	/**
	 * `widget-tabs.scss`: bold 20px/25px titles with a 1px border that only shows on the active one and around the
	 * content (20px padding, 10px on mobile). Vertical tabs put a 25%-wide menu beside the content.
	 */
	private function add_legacy_defaults( Style_Router $router, bool $vertical, string $align ): void {
		// The atomic tabs put 30px between the menu and the content; legacy has them touching.
		$router->set( self::ROOT, 'gap', '0px' );
		$router->add_default( self::ROOT, 'text-align', 'start' );

		// Atomic tabs are 160px wide boxes with a 2px border and a white background; legacy titles are text-sized
		// with a transparent border that the active one colors.
		$router->set( self::TAB, 'width', 'auto' );
		// A button centers its text; the legacy title is a div that reads from the start.
		$router->add_default( self::TAB, 'text-align', 'start' );
		$router->add_default( self::TAB, 'padding', '20px 25px' );
		$router->add_default( self::TAB, 'font-weight', '700' );
		$router->add_default( self::TAB, 'line-height', '1' );
		$router->set( self::TAB, 'background-color', 'transparent' );
		$router->set( self::TAB, 'background-color', 'transparent', Legacy_Css_Collector::DESKTOP, Style_Router::STATE_HOVER );
		$router->set( self::TAB, 'border-style', 'solid' );
		$router->set( self::TAB, 'border-color', 'transparent' );
		$router->add_default( self::TAB, 'border-width', '1px' );

		// The active title takes the border color; the content's border closes the box.
		$router->add_default( self::TAB_ACTIVE, 'border-color', $router->get( self::CONTENT, 'border-color' ) ?? self::DEFAULT_BORDER );
		$router->rewrite( self::TAB_ACTIVE, 'border-width', fn() => [] );

		$router->add_default( self::CONTENT, 'padding', '20px' );
		$router->add_default( self::CONTENT, 'padding', '10px', 'mobile' );

		// Legacy borders the content panels (horizontal) or the whole content column (vertical).
		$bordered = $vertical ? self::AREA : self::CONTENT;
		$other = $vertical ? self::CONTENT : self::AREA;

		foreach ( [ 'border-width', 'border-color' ] as $property ) {
			$value = $router->get( $other, $property );

			if ( null !== $value && ! $router->has( $bordered, $property ) ) {
				$router->set( $bordered, $property, $value );
			}

			$router->rewrite( $other, $property, fn() => [] );
		}

		$router->set( $bordered, 'border-style', 'solid' );
		$router->add_default( $bordered, 'border-width', '1px' );
		$router->add_default( $bordered, 'border-color', self::DEFAULT_BORDER );

		// The menu is a row (or a column beside the content); the atomic menu centers its tabs by default.
		$router->set( self::MENU, 'display', 'flex' );
		$router->set( self::MENU, 'flex-wrap', 'wrap' );

		if ( $vertical ) {
			$router->set( self::ROOT, 'flex-direction', 'row' );
			$router->set( self::ROOT, 'flex-direction', 'column', 'mobile' );
			$router->set( self::MENU, 'flex-direction', 'column' );
			$router->add_default( self::MENU, 'width', '25%' );
			$router->set( self::MENU, 'width', '100%', 'mobile' );
			$router->set( self::MENU, 'flex-shrink', '0' );
			$router->set( self::AREA, 'flex-grow', '1' );
		}

		$router->set( self::MENU, 'justify-content', [
			'center' => 'center',
			'end' => 'flex-end',
		][ $align ] ?? 'flex-start' );

		if ( 'stretch' === $align ) {
			$router->set( self::TAB, 'flex-grow', '1' );
		}
	}
}
