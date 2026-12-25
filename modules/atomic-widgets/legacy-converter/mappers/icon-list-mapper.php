<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Icon List → `e-list` › `e-list-item` › (`e-list-item-marker` › `e-svg`) + (`e-list-item-content` › `e-paragraph`).
 *
 * The spacing, layout and alignment come from settings and CSS classes, not from collected CSS, so they are read
 * from the settings. The legacy gap between icon and text is the text's 5px padding plus the SVG's
 * `0.25 × icon size` margin.
 */
class Icon_List_Mapper extends Widget_Mapper_Base {
	const ITEM = 'item';
	const DIVIDED_ITEM = 'divided-item';
	const MARKER = 'marker';
	const ICON = 'icon';
	const TEXT = 'text';

	const DEFAULT_INLINE_GAP = '16px';
	const TEXT_GAP = 5;

	public function get_legacy_type(): string {
		return 'icon-list';
	}

	protected function get_variable_routes(): array {
		return parent::get_variable_routes() + [
			'--e-icon-list-icon-size' => [
				'target' => self::ICON,
				'property' => 'width',
			],
			'--icon-vertical-align' => [
				'target' => self::ITEM,
				'property' => 'align-items',
			],
			'--icon-vertical-offset' => [
				'target' => self::MARKER,
				'property' => 'top',
			],
			'--e-icon-list-icon-align' => false,
			'--e-icon-list-icon-margin' => false,
		];
	}

	protected function get_selector_routes(): array {
		$routes = [
			' .elementor-icon-list-icon' => self::base( self::MARKER ),
			' .elementor-icon-list-icon i' => self::base( self::ICON ),
			' .elementor-icon-list-icon svg' => self::base( self::ICON ),
			' .elementor-icon-list-item:hover .elementor-icon-list-icon i' => self::hover( self::ICON ),
			' .elementor-icon-list-item:hover .elementor-icon-list-icon svg' => self::hover( self::ICON ),
			' .elementor-icon-list-text' => self::base( self::TEXT ),
			' .elementor-icon-list-item > .elementor-icon-list-text' => self::base( self::TEXT ),
			' .elementor-icon-list-item > a' => self::base( self::TEXT ),
			' .elementor-icon-list-item' => self::base( self::TEXT ),
			' .elementor-icon-list-item a' => self::base( self::TEXT ),
			' .elementor-icon-list-item:hover .elementor-icon-list-text' => self::hover( self::TEXT ),
		];

		// Spacing and dividers: read from the settings below.
		foreach ( [
			' .elementor-icon-list-items:not(.elementor-inline-items) .elementor-icon-list-item:not(:last-child)',
			' .elementor-icon-list-items:not(.elementor-inline-items) .elementor-icon-list-item:not(:first-child)',
			' .elementor-icon-list-items.elementor-inline-items .elementor-icon-list-item',
			' .elementor-icon-list-items.elementor-inline-items',
			' .elementor-icon-list-items.elementor-inline-items .elementor-icon-list-item:after',
			' .elementor-icon-list-item:not(:last-child):after',
			' .elementor-icon-list-items:not(.elementor-inline-items) .elementor-icon-list-item:not(:last-child):after',
			' .elementor-icon-list-items.elementor-inline-items .elementor-icon-list-item:not(:last-child):after',
			' .elementor-inline-items .elementor-icon-list-item:not(:last-child):after',
		] as $selector ) {
			$routes[ $selector ] = false;
		}

		return $routes;
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$items = is_array( $settings['icon_list'] ?? null ) ? $settings['icon_list'] : [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router || empty( $items ) ) {
			return null;
		}

		$is_inline = 'inline' === ( $settings['view'] ?? 'traditional' );

		$has_divider = 'yes' === ( $settings['divider'] ?? '' );

		$this->lay_out( $router, $settings, $is_inline, $has_divider );

		if ( $has_divider ) {
			$this->add_divider( $router, $settings, $is_inline );
		}

		$has_icons = false;
		$list_items = [];

		foreach ( array_values( $items ) as $index => $item ) {
			$svg = Icon_Builder::svg_setting( $item['selected_icon'] ?? null );
			$has_icons = $has_icons || null !== $svg;
			$item_children = [];

			if ( $svg ) {
				$icon = $context->make_node( 'e-svg', [ 'svg' => $svg ], $router->css( self::ICON ) );
				$item_children[] = Conversion_Context::named( $context->make_node( 'e-list-item-marker', [], $router->css( self::MARKER ), [ $icon ] ), 'Marker' );
			}

			$text = $context->make_node( 'e-paragraph', [
				'paragraph' => (string) ( $item['text'] ?? '' ),
				'tag' => 'p',
				'link' => self::link( $item['link'] ?? null ),
			], $router->css( self::TEXT ) );

			$item_children[] = Conversion_Context::named( $context->make_node( 'e-list-item-content', [], '', [ $text ] ), 'Content' );

			$item_target = $has_divider && $index < count( $items ) - 1 ? self::DIVIDED_ITEM : self::ITEM;

			$list_items[] = Conversion_Context::named(
				$context->make_node( 'e-list-item', [ 'show_markers' => null !== $svg ], $router->css( $item_target ), $item_children ),
				(string) ( $item['text'] ?? '' ),
				sprintf( 'List item %d', $index + 1 )
			);
		}

		return [
			$context->make_node( 'e-list', [ 'show_markers' => $has_icons ], $router->css( self::ROOT ), $list_items, $node['id'] ?? null ),
		];
	}

	/**
	 * The legacy divider is an `:after` line on every item but the last, in the middle of the space between items.
	 * Here each item but the last gets a border on its end side, with half the space as padding before it and the
	 * other half as the list gap after it.
	 */
	private function add_divider( Style_Router $router, array $settings, bool $is_inline ): void {
		$router->copy_target( self::ITEM, self::DIVIDED_ITEM );

		$weight = self::size( $settings['divider_weight'] ?? null ) ?? '1px';
		$router->set( self::DIVIDED_ITEM, 'border-width', $is_inline ? '0px ' . $weight . ' 0px 0px' : '0px 0px ' . $weight . ' 0px' );
		$router->set( self::DIVIDED_ITEM, 'border-style', (string) ( $settings['divider_style'] ?? 'solid' ) );
		$router->set( self::DIVIDED_ITEM, 'border-color', (string) ( $settings['divider_color'] ?? '#ddd' ) );

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$gap = $router->get( self::ROOT, $is_inline ? 'column-gap' : 'gap', $breakpoint );

			if ( null !== $gap ) {
				$router->set( self::DIVIDED_ITEM, $is_inline ? 'padding-inline-end' : 'padding-bottom', $gap, $breakpoint );
			}
		}
	}

	private static function half( string $size ): string {
		if ( preg_match( '/^([\d.]+)([a-z%]*)$/', trim( $size ), $m ) ) {
			return round( (float) $m[1] / 2, 2 ) . $m[2];
		}

		return 'calc(' . $size . ' / 2)';
	}

	private function lay_out( Style_Router $router, array $settings, bool $is_inline, bool $has_divider = false ): void {
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', $is_inline ? 'row' : 'column' );

		if ( $is_inline ) {
			$router->set( self::ROOT, 'flex-wrap', 'wrap' );
		}

		$router->add_default( self::ITEM, 'align-items', 'center' );

		// List items are 100% wide by default; inline, each is as wide as its text.
		if ( $is_inline ) {
			$router->set( self::ITEM, 'width', 'auto' );
		}
		$router->rewrite( self::ICON, 'fill', fn( $value ) => [ 'color' => $value ] );
		$router->rewrite( self::ICON, 'transition', fn( $value ) => [ 'transition' => str_replace( 'fill', 'color', $value ) ] );

		// The marker's own CSS sets a line-height tall box; legacy centers the icon on the text instead.
		$router->add_default( self::MARKER, 'height', 'auto' );

		if ( $router->has( self::MARKER, 'top' ) ) {
			$router->add_default( self::MARKER, 'position', 'relative' );
		}

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$suffix = Legacy_Css_Collector::DESKTOP === $breakpoint ? '' : '_' . $breakpoint;
			$space = self::size( $settings[ 'space_between' . $suffix ] ?? null );

			if ( null !== $space || Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$space = $space ?? ( $is_inline ? self::DEFAULT_INLINE_GAP : '0px' );
				$router->set( self::ROOT, $is_inline ? 'column-gap' : 'gap', $has_divider ? self::half( $space ) : $space, $breakpoint );
			}

			$size = $router->get( self::ICON, 'width', $breakpoint );

			if ( $size || Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$size = $size ?? '1em';
				$router->set( self::ICON, 'width', $size, $breakpoint );
				$router->set( self::ICON, 'height', $size, $breakpoint );
				$router->set( self::ITEM, 'gap', self::icon_gap( $size ), $breakpoint );
			}

			$align = $settings[ 'icon_align' . $suffix ] ?? null;

			if ( $align ) {
				$justify = [
					'left' => 'flex-start',
					'start' => 'flex-start',
					'center' => 'center',
					'right' => 'flex-end',
					'end' => 'flex-end',
				][ $align ] ?? 'flex-start';

				$router->set( $is_inline ? self::ROOT : self::ITEM, 'justify-content', $justify, $breakpoint );

				if ( ! $is_inline ) {
					$router->set( self::ITEM, 'text-align', 'flex-end' === $justify ? 'end' : ( 'center' === $justify ? 'center' : 'start' ), $breakpoint );
				}
			}
		}

		// The content slot grows by default; legacy items size to their text, so alignment can move them.
		$router->add_default( self::TEXT, 'margin', '0px' );
	}

	private static function icon_gap( string $size ): string {
		if ( preg_match( '/^([\d.]+)px$/', trim( $size ), $m ) ) {
			return round( self::TEXT_GAP + 0.25 * (float) $m[1], 2 ) . 'px';
		}

		return 'calc(' . self::TEXT_GAP . 'px + 0.25 * ' . $size . ')';
	}

	private static function size( $value ): ?string {
		if ( ! is_array( $value ) || ! isset( $value['size'] ) || '' === $value['size'] ) {
			return null;
		}

		return $value['size'] . ( $value['unit'] ?? 'px' );
	}
}
