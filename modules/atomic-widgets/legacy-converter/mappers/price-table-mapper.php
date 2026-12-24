<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Price Table (Pro) → an `e-flexbox` column with the legacy parts in their order: the header (heading,
 * subheading), the price row (original price, currency, integer, fraction and period), the features (a row of
 * icon and text each, with the dividers between them) and the footer (button, additional info). The ribbon is
 * left out. Defaults from `widget-price-table.scss`.
 */
class Price_Table_Mapper extends Widget_Mapper_Base {
	const HEADER = 'header';
	const HEADING = 'heading';
	const SUBHEADING = 'subheading';
	const PRICE = 'price';
	const ORIGINAL = 'original';
	const CURRENCY = 'currency';
	const INTEGER = 'integer';
	const AFTER = 'after';
	const FRACTION = 'fraction';
	const PERIOD = 'period';
	const FEATURES = 'features';
	const FEATURE = 'feature';
	const INNER = 'inner';
	const DIVIDER = 'divider';
	const FOOTER = 'footer';
	const BUTTON = 'button';
	const INFO = 'info';

	const HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

	const BREAKPOINTS = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];

	const CURRENCIES = [
		'dollar' => '$',
		'euro' => '€',
		'franc' => '₣',
		'pound' => '£',
		'ruble' => '₽',
		'shekel' => '₪',
		'baht' => '฿',
		'yen' => '¥',
		'won' => '₩',
		'guilder' => 'ƒ',
		'peso' => '₱',
		'peseta' => '₧',
		'lira' => '₤',
		'rupee' => '₨',
		'indian_rupee' => '₹',
		'real' => 'R$',
		'krona' => 'kr',
	];

	public function get_legacy_type(): string {
		return 'price-table';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-price-table' => self::base(),
			' .elementor-widget-container' => self::base(),
			' .elementor-price-table__header' => self::base( self::HEADER ),
			' .elementor-price-table__heading' => self::base( self::HEADING ),
			' .elementor-price-table__subheading' => self::base( self::SUBHEADING ),
			' .elementor-price-table__price' => self::base( self::PRICE ),
			' .elementor-price-table .elementor-price-table__price' => self::base( self::PRICE ),
			' .elementor-price-table__original-price' => self::base( self::ORIGINAL ),
			' .elementor-price-table__currency' => self::base( self::CURRENCY ),
			' .elementor-price-table__price > .elementor-price-table__currency' => self::base( self::CURRENCY ),
			' .elementor-price-table__integer-part' => self::base( self::INTEGER ),
			' .elementor-price-table__after-price' => self::base( self::AFTER ),
			' .elementor-price-table__fractional-part' => self::base( self::FRACTION ),
			' .elementor-price-table__period' => self::base( self::PERIOD ),
			' .elementor-price-table__features-list' => self::base( self::FEATURES ),
			' .elementor-price-table__features-list li' => self::base( self::FEATURE ),
			' .elementor-price-table__feature-inner' => self::base( self::INNER ),
			' .elementor-price-table__features-list li:before' => self::base( self::DIVIDER ),
			' .elementor-price-table__footer' => self::base( self::FOOTER ),
			' .elementor-price-table__button' => self::base( self::BUTTON ),
			' .elementor-price-table__button:hover' => self::hover( self::BUTTON ),
			' .elementor-price-table__additional_info' => self::base( self::INFO ),
			' .elementor-ribbon-inner' => false,
			// The item icon colors are read from the repeater settings.
			'~elementor-repeater-item-' => false,
		];
	}

	protected function get_variable_routes(): array {
		return array_merge( parent::get_variable_routes(), [
			'--e-price-table-header-background-color' => [
				'target' => self::HEADER,
				'property' => 'background-color',
			],
			'--e-price-table-features-list-color' => [
				'target' => self::FEATURES,
				'property' => 'color',
			],
		] );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$this->add_legacy_defaults( $router, $settings );

		$parts = array_filter( [
			$this->header( $settings, $router, $context ),
			$this->price( $settings, $router, $context ),
			$this->features( $settings, $router, $context ),
			$this->footer( $settings, $router, $context ),
		] );

		if ( 'yes' === ( $settings['show_ribbon'] ?? '' ) && ! empty( $settings['ribbon_title'] ) ) {
			$context->note( 'The ribbon was left out' );
		}

		return [
			$context->make_node( 'e-flexbox', [], $router->css( self::ROOT ), array_values( $parts ), $node['id'] ?? null ),
		];
	}

	private function header( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$nodes = [];
		$heading = (string) ( $settings['heading'] ?? '' );
		$subheading = (string) ( $settings['sub_heading'] ?? '' );

		if ( '' !== trim( $heading ) ) {
			$tag = $settings['heading_tag'] ?? 'h3';
			$nodes[] = in_array( $tag, self::HEADING_TAGS, true )
				? $context->make_node( 'e-heading', [
					'title' => $heading,
					'tag' => $tag,
				], $router->css( self::HEADING ) )
				: self::text( $heading, 'p', $router->css( self::HEADING ), $context );
		}

		if ( '' !== trim( $subheading ) ) {
			$nodes[] = self::text( $subheading, 'span', $router->css( self::SUBHEADING ), $context );
		}

		return empty( $nodes ) ? null : $context->make_node( 'e-flexbox', [], $router->css( self::HEADER ), $nodes );
	}

	private function price( array $settings, Style_Router $router, Conversion_Context $context ): array {
		$symbol = 'custom' === ( $settings['currency_symbol'] ?? 'dollar' )
			? (string) ( $settings['currency_symbol_custom'] ?? '' )
			: ( self::CURRENCIES[ $settings['currency_symbol'] ?? 'dollar' ] ?? '' );
		$symbol_after = 'after' === ( $settings['currency_position'] ?? 'before' );
		$format = '' === ( $settings['currency_format'] ?? '' ) ? '.' : $settings['currency_format'];
		$price = explode( $format, (string) ( $settings['price'] ?? '39.99' ), 2 );
		$period = (string) ( $settings['period'] ?? '' );
		$period_beside = 'beside' === ( $settings['period_position'] ?? 'below' );

		$currency = '' === $symbol ? null : self::text( $symbol, 'span', $router->css( self::CURRENCY ), $context );
		$nodes = [];

		if ( 'yes' === ( $settings['sale'] ?? '' ) && ! empty( $settings['original_price'] ) ) {
			$original = $symbol_after ? $settings['original_price'] . $symbol : $symbol . $settings['original_price'];
			$nodes[] = self::text( $original, 'span', $router->css( self::ORIGINAL ), $context );
		}

		if ( $currency && ! $symbol_after ) {
			$nodes[] = $currency;
		}

		// An empty atomic paragraph shows its placeholder text, so an empty integer part (".99") is left out.
		if ( '' !== $price[0] ) {
			$nodes[] = self::text( $price[0], 'span', $router->css( self::INTEGER ), $context );
		}

		$fraction = $price[1] ?? '';

		if ( '' !== $fraction || ( '' !== $period && $period_beside ) ) {
			// An empty atomic paragraph shows its placeholder text, so an empty fraction is left out.
			$after = '' === $fraction ? [] : [ self::text( $fraction, 'span', $router->css( self::FRACTION ), $context ) ];

			if ( '' !== $period && $period_beside ) {
				$after[] = self::text( $period, 'span', $router->css( self::PERIOD ), $context );
			}

			$nodes[] = $context->make_node( 'e-flexbox', [], $router->css( self::AFTER ), $after );
		}

		if ( $currency && $symbol_after ) {
			$nodes[] = $currency;
		}

		if ( '' !== $period && ! $period_beside ) {
			$nodes[] = self::text( $period, 'span', $router->css( self::PERIOD ), $context );
		}

		return $context->make_node( 'e-flexbox', [], $router->css( self::PRICE ), $nodes );
	}

	private function features( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$items = $settings['features_list'] ?? [];

		if ( empty( $items ) ) {
			return null;
		}

		$nodes = [];
		$divider = 'yes' === ( $settings['list_divider'] ?? 'yes' );

		if ( ! $divider ) {
			// Without dividers the legacy list puts an empty 10px block between the items: here, the list's gap.
			$router->set( self::FEATURES, 'gap', '10px' );
		}

		foreach ( array_values( $items ) as $index => $item ) {
			if ( $index > 0 && $divider ) {
				$nodes[] = $context->make_node( 'e-divider', [], $router->css( self::DIVIDER ) );
			}

			$inner = [];
			$svg = Icon_Builder::svg_setting( $item['selected_item_icon'] ?? null );

			if ( $svg ) {
				$color = $item['item_icon_color'] ?? '';
				$inner[] = $context->make_node(
					'e-svg',
					[ 'svg' => $svg ],
					'width: 1.3em; height: 1.3em; margin-inline-end: 10px; flex-shrink: 0;' . ( '' !== $color ? ' color: ' . $color . ';' : '' )
				);
			}

			$inner[] = self::text( '' !== (string) ( $item['item_text'] ?? '' ) ? $item['item_text'] : '&nbsp;', 'span', '', $context );

			$nodes[] = Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::FEATURE ), [
				$context->make_node( 'e-flexbox', [], $router->css( self::INNER ), $inner ),
			] ), (string) ( $item['item_text'] ?? '' ), sprintf( 'Feature %d', $index + 1 ) );
		}

		return $context->make_node( 'e-flexbox', [], $router->css( self::FEATURES ), $nodes );
	}

	private function footer( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$nodes = [];

		if ( ! empty( $settings['button_text'] ) ) {
			$nodes[] = $context->make_node( 'e-button', [
				'text' => (string) $settings['button_text'],
				'link' => self::link( $settings['link'] ?? null ),
			], $router->css( self::BUTTON ) );
		}

		if ( ! empty( $settings['footer_additional_info'] ) ) {
			$nodes[] = self::text( $settings['footer_additional_info'], 'p', $router->css( self::INFO ), $context );
		}

		return empty( $nodes ) ? null : $context->make_node( 'e-flexbox', [], $router->css( self::FOOTER ), $nodes );
	}

	private static function text( string $text, string $tag, string $css, Conversion_Context $context ): array {
		return $context->make_node( 'e-paragraph', [
			'paragraph' => $text,
			'tag' => $tag,
		], $css );
	}

	private function add_legacy_defaults( Style_Router $router, array $settings ): void {
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', 'column' );
		$router->set( self::ROOT, 'overflow', 'hidden' );
		$router->add_default( self::ROOT, 'padding', '0px' );
		$router->set( self::ROOT, 'gap', '0px' );
		$router->add_default( self::ROOT, 'background-color', '#f9fafa' );
		$router->add_default( self::ROOT, 'text-align', 'center' );

		self::column( $router, self::HEADER );
		$router->add_default( self::HEADER, 'background-color', '#555' );
		$router->add_default( self::HEADER, 'padding', '20px 0px' );

		$router->set( self::HEADING, 'margin', '0px' );
		$router->add_default( self::HEADING, 'color', '#fff' );
		$router->add_default( self::HEADING, 'font-size', '24px' );
		$router->add_default( self::HEADING, 'font-weight', '600' );
		$router->add_default( self::HEADING, 'line-height', '1.2' );

		$router->add_default( self::SUBHEADING, 'color', '#fff' );
		$router->add_default( self::SUBHEADING, 'font-size', '13px' );
		$router->add_default( self::SUBHEADING, 'font-weight', '400' );

		$router->set( self::PRICE, 'display', 'flex' );
		$router->set( self::PRICE, 'flex-direction', 'row' );
		$router->set( self::PRICE, 'flex-wrap', 'wrap' );
		$router->set( self::PRICE, 'align-items', 'center' );
		$router->add_default( self::PRICE, 'justify-content', 'center' );
		$router->add_default( self::PRICE, 'padding', '40px 0px' );
		$router->add_default( self::PRICE, 'color', '#555' );
		$router->add_default( self::PRICE, 'font-size', '65px' );
		$router->add_default( self::PRICE, 'font-weight', '800' );

		$router->add_default( self::ORIGINAL, 'align-self', 'center' );
		$router->add_default( self::ORIGINAL, 'font-size', '16px' );
		$router->add_default( self::ORIGINAL, 'font-weight', '400' );
		$router->add_default( self::ORIGINAL, 'line-height', '1' );
		$router->add_default( self::ORIGINAL, 'margin-inline-end', '15px' );
		$router->add_default( self::ORIGINAL, 'text-decoration', 'line-through' );

		// `calc(100em/100)`, as legacy writes the currency size, is `1em`.
		$router->rewrite( self::CURRENCY, 'font-size', fn( $value ) => [ 'font-size' => self::percent_of_em( $value ) ] );
		$router->add_default( self::CURRENCY, 'font-size', '0.3em' );
		$router->add_default( self::CURRENCY, 'line-height', '1' );
		$router->add_default( self::CURRENCY, 'margin-inline-end', '3px' );
		$router->add_default( self::CURRENCY, 'align-self', 'flex-start' );

		$router->add_default( self::INTEGER, 'line-height', '0.8' );

		self::column( $router, self::AFTER );
		$router->set( self::AFTER, 'flex-wrap', 'wrap' );
		$router->set( self::AFTER, 'align-items', 'flex-start' );
		$router->set( self::AFTER, 'align-self', 'stretch' );
		$router->add_default( self::AFTER, 'justify-content', 'flex-start' );
		$router->add_default( self::AFTER, 'text-align', 'start' );
		$router->set( self::AFTER, 'min-width', '0px' );
		// Atomic containers are 100% wide by default; this one sits beside the number.
		$router->set( self::AFTER, 'width', 'auto' );

		$router->add_default( self::FRACTION, 'font-size', '0.3em' );
		$router->add_default( self::FRACTION, 'line-height', '1' );

		// The period is `elementor-typo-excluded`: none of the price typography reaches it.
		$router->add_default( self::PERIOD, 'font-size', '13px' );
		$router->add_default( self::PERIOD, 'font-weight', '400' );
		$router->add_default( self::PERIOD, 'font-style', 'normal' );
		$router->add_default( self::PERIOD, 'line-height', 'normal' );
		$router->add_default( self::PERIOD, 'text-transform', 'none' );
		$router->add_default( self::PERIOD, 'letter-spacing', 'normal' );

		if ( 'beside' !== ( $settings['period_position'] ?? 'below' ) ) {
			$router->add_default( self::PERIOD, 'width', '100%' );
		}

		self::column( $router, self::FEATURES );
		$router->add_default( self::FEATURES, 'line-height', '1' );

		self::column( $router, self::FEATURE );
		$router->add_default( self::FEATURE, 'font-size', '14px' );
		$router->add_default( self::FEATURE, 'line-height', '1' );

		$router->set( self::INNER, 'display', 'flex' );
		$router->set( self::INNER, 'flex-direction', 'row' );
		$router->set( self::INNER, 'align-items', 'center' );
		$router->set( self::INNER, 'padding', '0px' );
		$router->rewrite( self::INNER, 'margin-left', fn( $value ) => [ 'margin-inline-start' => $value ] );
		$router->rewrite( self::INNER, 'margin-right', fn( $value ) => [ 'margin-inline-end' => $value ] );
		$router->add_default( self::INNER, 'margin-inline-start', '15px' );
		$router->add_default( self::INNER, 'margin-inline-end', '15px' );

		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$align = $router->cascaded( self::INNER, 'text-align', $breakpoint )
				?? $router->cascaded( self::ROOT, 'text-align', $breakpoint );

			if ( null !== $align ) {
				$router->set( self::INNER, 'justify-content', Media_Box_Mapper_Base::text_align_to_flex( $align ), $breakpoint );
			}
		}

		$this->divider( $router );

		self::column( $router, self::FOOTER );
		$router->set( self::FOOTER, 'align-items', 'center' );
		$router->add_default( self::FOOTER, 'padding', '30px 0px' );

		$size = Button_Mapper::BUTTON_SIZES[ $settings['button_size'] ?? 'md' ] ?? Button_Mapper::BUTTON_SIZES['md'];
		$router->add_default( self::BUTTON, 'font-size', $size[0] );
		$router->add_default( self::BUTTON, 'padding', $size[1] );
		$router->add_default( self::BUTTON, 'border-radius', $size[2] );
		$router->add_default( self::BUTTON, 'background-color', '#69727d' );
		$router->add_default( self::BUTTON, 'color', '#ffffff' );
		$router->add_default( self::BUTTON, 'line-height', '1' );

		$router->set( self::INFO, 'margin', '0px' );
		$router->add_default( self::INFO, 'font-size', '13px' );
		$router->add_default( self::INFO, 'line-height', '1.4' );
	}

	/**
	 * The line between features: a top border, with the legacy width as side margins and the gap above and below.
	 * Without the divider the same block keeps the space.
	 */
	private function divider( Style_Router $router ): void {
		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$width = $router->get( self::DIVIDER, 'border-top-width', $breakpoint );

			if ( null !== $width || Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$router->set( self::DIVIDER, 'border-width', ( $width ?? '2px' ) . ' 0px 0px 0px', $breakpoint );
			}
		}

		$router->rewrite( self::DIVIDER, 'border-top-width', fn() => [] );
		$router->rewrite( self::DIVIDER, 'border-top-style', fn( $value ) => [ 'border-style' => $value ] );
		$router->rewrite( self::DIVIDER, 'border-top-color', fn( $value ) => [ 'border-color' => $value ] );
		$router->rewrite( self::DIVIDER, 'margin-left', fn( $value ) => [ 'margin-inline-start' => $value ] );
		$router->rewrite( self::DIVIDER, 'margin-right', fn( $value ) => [ 'margin-inline-end' => $value ] );
		$router->rewrite( self::DIVIDER, 'margin-top', fn( $value ) => [ 'margin-block-start' => $value ] );
		$router->rewrite( self::DIVIDER, 'margin-bottom', fn( $value ) => [ 'margin-block-end' => $value ] );

		$router->add_default( self::DIVIDER, 'border-style', 'solid' );
		$router->add_default( self::DIVIDER, 'border-color', '#ddd' );
		$router->add_default( self::DIVIDER, 'margin-inline-start', '12.5%' );
		$router->add_default( self::DIVIDER, 'margin-inline-end', '12.5%' );
		$router->add_default( self::DIVIDER, 'margin-block-start', '15px' );
		$router->add_default( self::DIVIDER, 'margin-block-end', '15px' );

		$router->set( self::DIVIDER, 'height', '0px' );
		$router->set( self::DIVIDER, 'min-width', '0px' );
		$router->set( self::DIVIDER, 'padding', '0px' );
		Divider_Mapper::as_border_line( $router, self::DIVIDER );
	}

	private static function column( Style_Router $router, string $target ): void {
		$router->set( $target, 'display', 'flex' );
		$router->set( $target, 'flex-direction', 'column' );
		$router->add_default( $target, 'padding', '0px' );
		$router->add_default( $target, 'gap', '0px' );
	}

	private static function percent_of_em( string $value ): string {
		if ( preg_match( '/^calc\(\s*([\d.]+)em\s*\/\s*100\s*\)$/i', trim( $value ), $match ) ) {
			return ( (float) $match[1] / 100 ) . 'em';
		}

		return $value;
	}
}
