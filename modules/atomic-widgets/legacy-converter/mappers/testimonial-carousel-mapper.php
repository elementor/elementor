<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The Pro testimonial carousel becomes the atomic carousel with one testimonial per slide: the quote
 * (`e-paragraph`), the picture (`e-image`) and the name and title (`e-paragraph`s in a cite box), arranged as the
 * legacy layout setting says. With the picture inline or stacked, the cite sits next to or under the picture;
 * with it above, left or right, the cite follows the quote, as in legacy. The bubble skin keeps its colored quote
 * box but not the little arrow under it.
 */
class Testimonial_Carousel_Mapper extends Widget_Mapper_Base {
	const MAIN = 'main';
	const TESTIMONIAL = 'testimonial';
	const CONTENT = 'content';
	const TEXT = 'text';
	const FOOTER = 'footer';
	const IMAGE = 'image';
	const CITE = 'cite';
	const NAME = 'name';
	const TITLE = 'title';

	const BUBBLE_BACKGROUND = '#f9fafa';

	const FLEX_ALIGN = [
		'left' => 'flex-start',
		'center' => 'center',
		'right' => 'flex-end',
	];

	// The atomic text-align knows start and end, not left and right.
	const TEXT_ALIGN = [
		'left' => 'start',
		'center' => 'center',
		'right' => 'end',
	];

	public function get_legacy_type(): string {
		return 'testimonial-carousel';
	}

	protected function get_selector_routes(): array {
		return array_merge( [
			' .elementor-main-swiper .swiper-slide' => self::base( Carousel_Builder::SLIDE ),
			' .elementor-main-swiper' => self::base( self::MAIN ),
			'~elementor-arrows-yes \.elementor-main-swiper' => false,
			'~elementor-testimonial__content:after' => false,
			' .elementor-testimonial' => self::base( self::TESTIMONIAL ),
			' .elementor-testimonial__content' => self::base( self::CONTENT ),
			' .elementor-testimonial__text' => self::base( self::TEXT ),
			'~elementor-testimonial__image img' => self::base( self::IMAGE ),
			'~elementor-testimonial__image \+ cite' => self::base( self::CITE ),
			'~elementor-testimonial__footer' => self::base( self::FOOTER ),
			' .elementor-testimonial__name' => self::base( self::NAME ),
			' .elementor-testimonial__title' => self::base( self::TITLE ),
		], Carousel_Builder::swiper_routes() );
	}

	protected function get_variable_routes(): array {
		return array_merge( parent::get_variable_routes(), Carousel_Builder::swiper_variables() );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		if ( ! Carousel_Builder::is_available() ) {
			$context->note( 'The atomic carousel needs Elementor Pro' );

			return null;
		}

		$instance = $context->create_legacy_instance( $node );
		$settings = $instance ? $instance->get_settings() : ( $node['settings'] ?? [] );
		$slides = array_values( array_filter( (array) ( $settings['slides'] ?? [] ), fn( $slide ) => is_array( $slide ) && (
			'' !== trim( (string) ( $slide['content'] ?? '' ) )
			|| '' !== trim( (string) ( $slide['name'] ?? '' ) )
			|| '' !== trim( (string) ( $slide['title'] ?? '' ) )
			|| ! empty( $slide['image']['url'] )
			|| ! empty( $slide['image']['id'] )
		) ) );

		if ( ! $slides ) {
			$context->note( 'The carousel has no testimonials' );

			return null;
		}

		$pagination = (string) ( $settings['pagination'] ?? 'bullets' );

		if ( ! in_array( $pagination, [ '', 'bullets' ], true ) ) {
			$context->note( sprintf( 'The "%s" pagination has no atomic equivalent', $pagination ) );
			$pagination = '';
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$bubble = 'bubble' === ( $settings['skin'] ?? 'default' );
		$layout = $bubble ? 'image_inline' : (string) ( $settings['layout'] ?? 'image_inline' );
		$has_image = (bool) array_filter( $slides, fn( $slide ) => ! empty( $slide['image']['url'] ) || ! empty( $slide['image']['id'] ) );
		$this->add_legacy_defaults( $router, $settings, $layout, $bubble, $has_image );

		$effect = (string) ( $settings['effect'] ?? 'slide' );
		$fade = 'fade' === $effect;
		$count = count( $slides );
		$per_view = array_map( fn( $value ) => $fade ? 1 : min( $count, $value ), Carousel_Builder::slides_per_view( $settings, 'slides_per_view', 1 ) );
		$gaps = Carousel_Builder::cascade( $settings, 'space_between', 10 );

		$css = Carousel_Builder::swiper_css( $router, self::ROOT, [
			'gaps' => $fade ? array_map( fn() => 0, $gaps ) : $gaps,
			'arrows_outside' => true,
			'dots_inside' => 'inside' === ( $settings['pagination_position'] ?? 'outside' ),
			'dot_gap' => $settings['pagination_gap'] ?? null,
			'arrow_size' => '20px',
		] );

		$size = (string) ( $settings['image_size_size'] ?? 'full' );
		$cite_in_footer = in_array( $layout, [ 'image_inline', 'image_stacked' ], true );
		$slide_nodes = [];
		$slide_names = [];

		foreach ( $slides as $index => $slide ) {
			$quote = null;
			$content = (string) ( $slide['content'] ?? '' );

			if ( '' !== trim( $content ) ) {
				$quote = $context->make_node( 'e-paragraph', [
					'paragraph' => $content,
					'tag' => 'p',
				], $router->css( self::TEXT ) );
			}

			$image = null;

			if ( ! empty( $slide['image']['id'] ) || ! empty( $slide['image']['url'] ) ) {
				$image = $context->make_node( 'e-image', [
					'image' => [
						'src' => ! empty( $slide['image']['id'] ) ? [ 'id' => (int) $slide['image']['id'] ] : [ 'url' => (string) $slide['image']['url'] ],
						'size' => $size,
					],
				], $router->css( self::IMAGE ) );
			}

			$lines = [];

			foreach ( [
				self::NAME => 'name',
				self::TITLE => 'title',
			] as $target => $key ) {
				$text = (string) ( $slide[ $key ] ?? '' );

				if ( '' !== trim( $text ) ) {
					$lines[] = $context->make_node( 'e-paragraph', [
						'paragraph' => $text,
						'tag' => 'p',
					], $router->css( $target ) );
				}
			}

			$cite = $lines ? Conversion_Context::named( $context->make_node( 'e-div-block', [], $router->css( self::CITE ), $lines ), 'Cite' ) : null;

			// The quote, with the cite under it when the picture stands apart.
			$body = array_values( array_filter( [ $quote, $cite_in_footer ? null : $cite ] ) );
			$body = count( $body ) > 1
				? [ Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::CONTENT ), $body ), 'Quote' ) ]
				: $body;

			$footer = array_values( array_filter( [ $image, $cite_in_footer ? $cite : null ] ) );
			$footer = $footer
				? [ Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::FOOTER ), $footer ), 'Footer' ) ]
				: [];

			// The picture (and whatever sits with it) comes first when it is above or at the start.
			$parts = in_array( $layout, [ 'image_above', 'image_left' ], true )
				? array_merge( $footer, $body )
				: array_merge( $body, $footer );

			$slide_nodes[] = [
				Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::TESTIMONIAL ), $parts ), 'Testimonial' ),
			];

			$slide_names[] = '' !== trim( (string) ( $slide['name'] ?? '' ) ) ? (string) $slide['name'] : sprintf( 'Slide %d', $index + 1 );
		}

		$is_on = fn( string $key ) => 'yes' === (string) ( $settings[ $key ] ?? 'yes' );

		return [
			Carousel_Builder::build( $context, $slide_nodes, [
				'slides_per_view' => $per_view,
				'slides_to_scroll' => array_map( fn( $value ) => $fade ? 1 : min( $count, $value ), Carousel_Builder::cascade( $settings, 'slides_to_scroll', 1 ) ),
				'autoplay' => $is_on( 'autoplay' ),
				'autoplay_delay' => $settings['autoplay_speed'] ?? 5000,
				'pause_on_hover' => $is_on( 'pause_on_hover' ),
				'pause_on_interaction' => $is_on( 'pause_on_interaction' ),
				'loop' => $is_on( 'loop' ),
				'speed' => $settings['speed'] ?? 500,
				'fade' => $fade,
				'arrows' => $is_on( 'show_arrows' ),
				'dots' => 'bullets' === $pagination,
				'name' => (string) ( $settings['slides_name'] ?? '' ),
				'slide_names' => $slide_names,
			], $css, $node['id'] ?? null ),
		];
	}

	/**
	 * `testimonial-carousel.scss`: a 95%-wide swiper, round pictures, a 14px cite with a bold name, 20px between
	 * picture and cite, 25px between quote and footer, 15px between stacked picture and cite; the alignment setting
	 * aligns the text and the footer. The legacy gaps are margins and paddings on the footer and the cite; here they
	 * become flex gaps on the boxes that hold them.
	 */
	/**
	 * The first of the properties legacy sets to a real gap: a gap control writes one side and zeroes the other
	 * (`margin-left: gap; margin-right: 0` and the RTL mirror), so a zero is not the gap.
	 *
	 * @param array<string, string> $declarations property → value, one breakpoint of a target.
	 * @param string[]              $properties   The sides to look at, in order.
	 */
	private static function first_gap( array $declarations, array $properties ): ?string {
		foreach ( $properties as $property ) {
			$value = $declarations[ $property ] ?? null;

			// A bare 0 is the mirror rule zeroing the other side; an explicit 0px gap is kept.
			if ( null !== $value && '0' !== trim( $value ) ) {
				return $value;
			}
		}

		return null;
	}

	private function add_legacy_defaults( Style_Router $router, array $settings, string $layout, bool $bubble, bool $has_image ): void {
		$slide = Carousel_Builder::SLIDE;
		$side = in_array( $layout, [ 'image_left', 'image_right' ], true );
		$stacked = 'image_stacked' === $layout;

		// The width setting sizes the swiper inside the widget; the carousel is the widget here.
		foreach ( Carousel_Builder::BREAKPOINTS as $breakpoint ) {
			$width = $router->get( self::MAIN, 'width', $breakpoint );

			if ( $width ) {
				$router->set( self::ROOT, 'width', $width, $breakpoint );
			}
		}

		$router->remove_target( self::MAIN );
		$router->add_default( self::ROOT, 'width', '95%' );
		$router->add_default( self::ROOT, 'margin-left', 'auto' );
		$router->add_default( self::ROOT, 'margin-right', 'auto' );
		$router->add_default( $slide, 'align-self', 'stretch' );

		// The legacy gaps, read before the margins and paddings that carry them are dropped.
		$content_gap = [];
		$image_gap = [];

		foreach ( Carousel_Builder::BREAKPOINTS as $breakpoint ) {
			$footer = $router->get_target( self::FOOTER )[ $breakpoint ][''] ?? [];
			$content_gap[ $breakpoint ] = self::first_gap( $footer, [ 'margin-top', 'margin-bottom', 'padding-right', 'padding-left' ] );

			$cite = $router->get_target( self::CITE )[ $breakpoint ][''] ?? [];
			$image_gap[ $breakpoint ] = self::first_gap( $cite, [ 'margin-top', 'margin-left', 'margin-right' ] );
		}

		foreach ( [ 'margin-top', 'margin-bottom', 'margin', 'padding', 'padding-top', 'padding-right', 'padding-left', 'flex-direction', 'justify-content' ] as $property ) {
			$router->rewrite( self::FOOTER, $property, fn() => [] );
		}

		foreach ( [ 'margin-left', 'margin-right', 'margin-top', 'margin', 'text-align' ] as $property ) {
			$router->rewrite( self::CITE, $property, fn() => [] );
		}

		// The testimonial: a column (quote over footer), or a row with the picture beside the quote.
		$router->set( self::TESTIMONIAL, 'display', 'flex' );
		$router->set( self::TESTIMONIAL, 'flex-direction', $side ? 'row' : 'column' );
		$router->set( self::TESTIMONIAL, 'width', '100%' );
		$router->set( self::TESTIMONIAL, 'align-items', 'stretch' );
		$router->add_default( self::TESTIMONIAL, 'text-align', 'center' );

		foreach ( $content_gap as $breakpoint => $gap ) {
			if ( null !== $gap ) {
				$router->set( self::TESTIMONIAL, 'gap', $gap, $breakpoint );
			}
		}

		$router->add_default( self::TESTIMONIAL, 'gap', $side ? '20px' : '25px' );

		// The quote box: the bubble skin's background and padding go on the text; when the cite follows the quote,
		// the two share a column with the legacy 25px between them.
		foreach ( [ 'background-color', 'padding', 'border-radius', 'border-style', 'border-color', 'border-width' ] as $property ) {
			foreach ( Carousel_Builder::BREAKPOINTS as $breakpoint ) {
				$value = $router->get( self::CONTENT, $property, $breakpoint );

				if ( null !== $value ) {
					$router->set( self::TEXT, $property, $value, $breakpoint );
				}
			}

			$router->rewrite( self::CONTENT, $property, fn() => [] );
		}

		if ( $bubble ) {
			$router->add_default( self::TEXT, 'background-color', self::BUBBLE_BACKGROUND );
			$router->add_default( self::TEXT, 'padding', '20px' );
		}

		$router->set( self::CONTENT, 'display', 'flex' );
		$router->set( self::CONTENT, 'flex-direction', 'column' );
		$router->add_default( self::CONTENT, 'gap', '25px' );
		$router->set( self::CONTENT, 'flex-grow', '1' );
		$router->set( self::CONTENT, 'min-width', '0px' );

		$router->set( self::TEXT, 'flex-grow', '1' );
		$router->set( self::TEXT, 'min-width', '0px' );

		// The footer: the picture with the cite beside it (inline), under it (stacked), or alone.
		$router->set( self::FOOTER, 'display', 'flex' );
		$router->set( self::FOOTER, 'flex-direction', $stacked || $side ? 'column' : 'row' );
		$router->set( self::FOOTER, 'flex-shrink', '0' );
		$router->set( self::FOOTER, 'flex-grow', '0' );
		$router->set( self::FOOTER, 'width', 'auto' );
		$router->add_default( self::FOOTER, 'align-items', 'center' );

		foreach ( $image_gap as $breakpoint => $gap ) {
			if ( null !== $gap ) {
				$router->set( self::FOOTER, 'gap', $gap, $breakpoint );
			}
		}

		$router->add_default( self::FOOTER, 'gap', $stacked ? '15px' : '20px' );

		if ( $side ) {
			$router->set( self::FOOTER, 'text-align', 'center' );
			$router->set( self::FOOTER, 'justify-content', 'flex-start' );
		}

		$router->add_default( self::IMAGE, 'border-radius', '999px' );
		$router->add_default( self::IMAGE, 'object-fit', 'cover' );
		$router->add_default( self::IMAGE, 'flex-shrink', '0' );
		$router->add_default( self::IMAGE, 'max-width', '100%' );

		$router->set( self::CITE, 'display', 'flex' );
		$router->set( self::CITE, 'flex-direction', 'column' );
		$router->set( self::CITE, 'width', 'auto' );
		$router->set( self::CITE, 'flex-grow', '0' );
		$router->set( self::CITE, 'flex-shrink', '1' );
		$router->add_default( self::CITE, 'font-size', '14px' );
		$router->add_default( self::CITE, 'line-height', '1.5' );
		$router->add_default( self::NAME, 'font-weight', '700' );

		foreach ( [ self::NAME, self::TITLE ] as $target ) {
			$router->add_default( $target, 'margin', '0px' );
		}

		// The alignment is a class on the widget, so it is read from the settings.
		$by_breakpoint = [
			Legacy_Css_Collector::DESKTOP => (string) ( $settings['alignment'] ?? 'center' ),
			'tablet' => (string) ( $settings['alignment_tablet'] ?? '' ),
			'mobile' => (string) ( $settings['alignment_mobile'] ?? '' ),
		];

		foreach ( $by_breakpoint as $breakpoint => $alignment ) {
			if ( ! in_array( $alignment, [ 'left', 'center', 'right' ], true ) ) {
				continue;
			}

			$flex = self::FLEX_ALIGN[ $alignment ];
			$router->set( self::TESTIMONIAL, 'text-align', self::TEXT_ALIGN[ $alignment ], $breakpoint );

			if ( $stacked ) {
				$router->set( self::FOOTER, 'align-items', $flex, $breakpoint );
			}

			if ( ! $side ) {
				$router->set( self::FOOTER, 'justify-content', $flex, $breakpoint );
				$router->set( self::FOOTER, 'align-self', $flex, $breakpoint );
			}

			// Inline next to a picture, the centered cite reads from its start.
			if ( 'image_inline' === $layout && $has_image && 'center' === $alignment ) {
				$router->set( self::CITE, 'text-align', 'start', $breakpoint );
			}
		}
	}
}
