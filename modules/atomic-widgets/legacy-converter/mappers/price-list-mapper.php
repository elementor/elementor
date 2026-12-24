<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Price List (Pro) → an `e-flexbox` column of items. Each item is an `e-flexbox` row (linked when the item has a
 * link) with the optional image (`e-image`) and the text: a header row (title, dotted separator, price) above the
 * description. Defaults from `widget-price-list.scss`.
 */
class Price_List_Mapper extends Widget_Mapper_Base {
	const ITEM = 'item';
	const IMAGE = 'image';
	const TEXT = 'text';
	const HEADER = 'header';
	const TITLE = 'title';
	const SEPARATOR = 'separator';
	const PRICE = 'price';
	const DESCRIPTION = 'description';
	const SPACING = 'spacing';

	const HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

	const TEXT_PROPERTIES = [
		'color',
		'font-family',
		'font-size',
		'font-weight',
		'text-transform',
		'font-style',
		'text-decoration',
		'line-height',
		'letter-spacing',
		'word-spacing',
	];

	const BREAKPOINTS = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];

	public function get_legacy_type(): string {
		return 'price-list';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-price-list' => self::base(),
			' .elementor-price-list li:not(:last-child)' => self::base( self::SPACING ),
			' .elementor-price-list-item' => self::base( self::ITEM ),
			' .elementor-price-list-image' => self::base( self::IMAGE ),
			' .elementor-price-list-image img' => self::base( self::IMAGE ),
			' .elementor-price-list-image + .elementor-price-list-text' => self::base( self::TEXT ),
			' .elementor-price-list-text' => self::base( self::TEXT ),
			' .elementor-price-list-header' => self::base( self::HEADER ),
			' .elementor-price-list-title' => self::base( self::HEADER ),
			' .elementor-price-list-separator' => self::base( self::SEPARATOR ),
			' .elementor-price-list-price' => self::base( self::PRICE ),
			' .elementor-price-list-description' => self::base( self::DESCRIPTION ),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$this->lay_out( $router, $settings );

		$items = [];

		foreach ( array_values( $settings['price_list'] ?? [] ) as $index => $item ) {
			$mapped = $this->item( $item, $settings, $router, $context );

			if ( $mapped ) {
				$items[] = Conversion_Context::named( $mapped, (string) ( $item['title'] ?? '' ), sprintf( 'Item %d', $index + 1 ) );
			}
		}

		return [
			$context->make_node( 'e-flexbox', [], $router->css( self::ROOT ), $items, $node['id'] ?? null ),
		];
	}

	private function item( array $item, array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$title = (string) ( $item['title'] ?? '' );
		$price = (string) ( $item['price'] ?? '' );
		$description = (string) ( $item['item_description'] ?? '' );

		if ( '' === trim( $title . $price . $description ) ) {
			return null;
		}

		$nodes = [];

		if ( ! empty( $item['image']['url'] ) ) {
			$nodes[] = $context->make_node( 'e-image', [
				'image' => [
					'src' => ! empty( $item['image']['id'] ) ? [ 'id' => (int) $item['image']['id'] ] : [ 'url' => (string) $item['image']['url'] ],
					'size' => $settings['image_size_size'] ?? 'thumbnail',
				],
			], $router->css( self::IMAGE ) );
		}

		$text = [];

		if ( '' !== trim( $title . $price ) ) {
			$header = [];

			if ( '' !== trim( $title ) ) {
				$header[] = self::text_node( $title, $settings['title_tag'] ?? 'span', $router->css( self::TITLE ), $context );
			}

			if ( 'none' !== ( $settings['separator_style'] ?? 'dotted' ) ) {
				$header[] = $context->make_node( 'e-divider', [], $router->css( self::SEPARATOR ) );
			}

			if ( '' !== trim( $price ) ) {
				$header[] = $context->make_node( 'e-paragraph', [
					'paragraph' => $price,
					'tag' => 'span',
				], $router->css( self::PRICE ) );
			}

			$text[] = $context->make_node( 'e-flexbox', [], $router->css( self::HEADER ), $header );
		}

		if ( '' !== trim( $description ) ) {
			$text[] = self::text_node( $description, $settings['description_tag'] ?? 'p', $router->css( self::DESCRIPTION ), $context );
		}

		$nodes[] = $context->make_node( 'e-flexbox', [], $router->css( self::TEXT ), $text );

		return $context->make_node( 'e-flexbox', [
			'link' => self::link( $item['link'] ?? null ),
		], $router->css( self::ITEM ), $nodes );
	}

	private static function text_node( string $text, string $tag, string $css, Conversion_Context $context ): array {
		if ( in_array( $tag, self::HEADING_TAGS, true ) ) {
			return $context->make_node( 'e-heading', [
				'title' => $text,
				'tag' => $tag,
			], $css );
		}

		return $context->make_node( 'e-paragraph', [
			'paragraph' => $text,
			'tag' => 'span' === $tag ? 'span' : 'p',
		], $css );
	}

	private function lay_out( Style_Router $router, array $settings ): void {
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', 'column' );
		$router->add_default( self::ROOT, 'padding', '0px' );
		$router->rewrite( self::ROOT, 'list-style', fn() => [] );

		// The space between items is the items' bottom margin in legacy, a gap here.
		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$gap = $router->get( self::SPACING, 'margin-bottom', $breakpoint );

			if ( null !== $gap ) {
				$router->set( self::ROOT, 'gap', $gap, $breakpoint );
			}
		}

		$router->add_default( self::ROOT, 'gap', '20px' );

		$router->set( self::ITEM, 'display', 'flex' );
		$router->set( self::ITEM, 'flex-direction', 'row' );
		$router->set( self::ITEM, 'padding', '0px' );
		$router->add_default( self::ITEM, 'align-items', 'flex-start' );

		$router->set( self::IMAGE, 'flex-shrink', '0' );
		$router->add_default( self::IMAGE, 'max-width', '50%' );
		$router->rewrite( self::IMAGE, 'padding-right', fn( $value ) => [ 'padding-inline-end' => self::halve( $value ) ] );
		$router->rewrite( self::IMAGE, 'padding-left', fn( $value ) => [ 'padding-inline-end' => self::halve( $value ) ] );
		$router->add_default( self::IMAGE, 'padding-inline-end', '25px' );

		$router->set( self::TEXT, 'display', 'flex' );
		$router->set( self::TEXT, 'flex-direction', 'column' );
		$router->set( self::TEXT, 'flex-grow', '1' );
		$router->set( self::TEXT, 'padding-block', '0px' );
		$router->set( self::TEXT, 'padding-inline-end', '0px' );
		$router->rewrite( self::TEXT, 'padding-left', fn( $value ) => [ 'padding-inline-start' => self::halve( $value ) ] );
		$router->rewrite( self::TEXT, 'padding-right', fn( $value ) => [ 'padding-inline-start' => self::halve( $value ) ] );
		$router->add_default( self::TEXT, 'padding-inline-start', '0px' );

		// The header's text styles are the title's; the price takes them where it has none of its own.
		foreach ( self::TEXT_PROPERTIES as $property ) {
			foreach ( self::BREAKPOINTS as $breakpoint ) {
				$value = $router->get( self::HEADER, $property, $breakpoint );

				if ( null === $value ) {
					continue;
				}

				$router->set( self::TITLE, $property, $value, $breakpoint );
				$router->add_default( self::PRICE, $property, $value, $breakpoint );
			}

			$router->rewrite( self::HEADER, $property, fn() => [] );
		}

		$router->set( self::HEADER, 'display', 'flex' );
		$router->set( self::HEADER, 'flex-direction', 'row' );
		$router->set( self::HEADER, 'align-items', 'center' );
		$router->set( self::HEADER, 'justify-content', 'space-between' );
		$router->set( self::HEADER, 'padding', '0px' );
		$router->add_default( self::HEADER, 'margin-bottom', '10px' );

		$router->add_default( self::TITLE, 'font-size', '19px' );
		$router->add_default( self::TITLE, 'font-weight', '600' );
		$router->add_default( self::TITLE, 'max-width', '80%' );
		$router->set( self::TITLE, 'margin', '0px' );

		$router->add_default( self::PRICE, 'font-size', '19px' );
		$router->add_default( self::PRICE, 'font-weight', '600' );

		$router->add_default( self::DESCRIPTION, 'font-size', '14px' );
		$router->set( self::DESCRIPTION, 'margin', '0px' );

		$this->separator( $router );
	}

	/**
	 * A line drawn by the bottom border alone; the builder takes a border style for every side, so the other sides
	 * get no width.
	 */
	private function separator( Style_Router $router ): void {
		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$width = $router->get( self::SEPARATOR, 'border-bottom-width', $breakpoint );

			if ( null !== $width || Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$router->set( self::SEPARATOR, 'border-width', '0px 0px ' . ( $width ?? '2px' ) . ' 0px', $breakpoint );
			}
		}

		$router->rewrite( self::SEPARATOR, 'border-bottom-width', fn() => [] );
		$router->rewrite( self::SEPARATOR, 'border-bottom-style', fn( $value ) => [ 'border-style' => $value ] );
		$router->rewrite( self::SEPARATOR, 'border-bottom-color', fn( $value ) => [ 'border-color' => $value ] );
		$router->add_default( self::SEPARATOR, 'border-style', 'dotted' );

		$router->rewrite( self::SEPARATOR, 'margin-left', fn( $value ) => [ 'margin-inline' => $value ] );
		$router->rewrite( self::SEPARATOR, 'margin-right', fn( $value ) => [ 'margin-inline' => $value ] );
		$router->add_default( self::SEPARATOR, 'margin-inline', '10px' );

		// Atomic containers are 100% wide by default; the line only fills what the title and price leave.
		$router->set( self::SEPARATOR, 'width', 'auto' );
		$router->set( self::SEPARATOR, 'flex-grow', '1' );
		$router->set( self::SEPARATOR, 'height', '0px' );
		$router->set( self::SEPARATOR, 'min-width', '0px' );
		Divider_Mapper::as_border_line( $router, self::SEPARATOR );
		$router->set( self::SEPARATOR, 'padding', '0px' );
	}

	/**
	 * `calc(20px/2)` as legacy writes the image spacing, worked out to `10px`.
	 */
	private static function halve( string $value ): string {
		if ( preg_match( '/^calc\(\s*([\d.]+)([a-z%]+)\s*\/\s*2\s*\)$/i', trim( $value ), $match ) ) {
			return ( (float) $match[1] / 2 ) . $match[2];
		}

		return $value;
	}
}
