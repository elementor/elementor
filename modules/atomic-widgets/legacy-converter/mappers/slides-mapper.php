<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The Pro Slides widget becomes the atomic carousel, one slide per repeater item: the slide carries the item's
 * background (color, image, overlay) and the content box inside it holds the heading, the description and the
 * button. The Ken Burns zoom and the content entrance animation have no atomic equivalent and are left out.
 */
class Slides_Mapper extends Widget_Mapper_Base {
	const INNER = 'inner';
	const CONTENTS = 'contents';
	const HEADING = 'heading';
	const HEADING_GAP = 'heading-gap';
	const DESCRIPTION = 'description';
	const DESCRIPTION_GAP = 'description-gap';
	const BUTTON = 'button';

	const ITEM_PARTS = [
		'bg' => ' .swiper-slide-bg',
		'overlay' => ' .elementor-background-overlay',
		'inner' => ' .swiper-slide-inner',
		'contents' => ' .swiper-slide-contents',
		'heading' => ' .swiper-slide-inner .elementor-slide-heading',
		'description' => ' .swiper-slide-inner .elementor-slide-description',
		'button' => ' .swiper-slide-inner .elementor-slide-button',
	];

	/** @var string[] */
	private array $item_ids = [];

	public function get_legacy_type(): string {
		return 'slides';
	}

	protected function get_selector_routes(): array {
		$routes = [
			' .swiper-slide' => self::base( Carousel_Builder::SLIDE ),
			' .swiper-slide-inner' => self::base( self::INNER ),
			' .swiper-slide-contents' => self::base( self::CONTENTS ),
			' .elementor-slide-heading' => self::base( self::HEADING ),
			' .swiper-slide-inner .elementor-slide-heading:not(:last-child)' => self::base( self::HEADING_GAP ),
			' .elementor-slide-description' => self::base( self::DESCRIPTION ),
			' .swiper-slide-inner .elementor-slide-description:not(:last-child)' => self::base( self::DESCRIPTION_GAP ),
			' .elementor-slide-button' => self::base( self::BUTTON ),
			' .elementor-slide-button:hover' => self::hover( self::BUTTON ),
		];

		foreach ( $this->item_ids as $id ) {
			foreach ( self::ITEM_PARTS as $part => $selector ) {
				$routes[ ' .elementor-repeater-item-' . $id . $selector ] = self::base( $part . '-' . $id );
			}
		}

		return array_merge( $routes, Carousel_Builder::swiper_routes() );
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
		$slides = array_values( array_filter( (array) ( $settings['slides'] ?? [] ), 'is_array' ) );

		if ( ! $slides ) {
			$context->note( 'The widget has no slides' );

			return null;
		}

		$this->item_ids = array_filter( array_map( fn( $slide ) => (string) ( $slide['_id'] ?? '' ), $slides ) );
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$this->add_legacy_defaults( $router, $settings );

		if ( 'none' !== ( $settings['content_animation'] ?? 'fadeInUp' ) && '' !== ( $settings['content_animation'] ?? '' ) ) {
			$context->note( 'The content animation was left out' );
		}

		$navigation = (string) ( $settings['navigation'] ?? 'both' );
		$fade = 'fade' === ( $settings['transition'] ?? 'slide' );

		$css = Carousel_Builder::swiper_css( $router, self::ROOT, [
			'gaps' => array_map( fn() => 0, Carousel_Builder::cascade( $settings, 'space_between', 0 ) ),
			'arrows_outside' => 'outside' === ( $settings['arrows_position'] ?? 'inside' ),
			'dots_inside' => 'inside' === ( $settings['dots_position'] ?? 'inside' ),
			'dot_gap' => $settings['dots_gap'] ?? null,
		] );

		$heading_tag = (string) ( $settings['slides_title_tag'] ?? 'div' );
		$slide_css = [];
		$slide_nodes = [];
		$slide_names = [];

		foreach ( $slides as $index => $slide ) {
			$id = (string) ( $slide['_id'] ?? '' );
			// The routed targets carry the item's own legacy styles by its `_id`; the output targets are keyed by
			// position, so two items with the same (or no) `_id` don't inherit each other's styles.
			$own = fn( string $part ) => $part . '-' . $id;
			$out = fn( string $part ) => $part . '-' . $index;

			$slide_target = $out( 'slide' );
			$router->copy_target( Carousel_Builder::SLIDE, $slide_target );
			$router->merge_target( $own( 'inner' ), $slide_target );
			$router->merge_target( $own( 'bg' ), $slide_target );
			$this->overlay_to_background_layer( $router, $slide_target, $own( 'overlay' ), $context );

			if ( 'yes' === ( $slide['background_ken_burns'] ?? '' ) ) {
				$context->note( 'The Ken Burns effect was left out' );
			}

			$slide_css[] = $router->css( $slide_target );

			$contents = [];
			$parts = array_filter( [
				'heading' => (string) ( $slide['heading'] ?? '' ),
				'description' => (string) ( $slide['description'] ?? '' ),
				'button' => (string) ( $slide['button_text'] ?? '' ),
			], fn( $text ) => '' !== trim( $text ) );
			$last = array_key_last( $parts );
			$link = self::link( $slide['link'] ?? null );
			$link_on_button = 'button' === ( $slide['link_click'] ?? 'slide' );

			foreach ( $parts as $part => $text ) {
				$target = $own( $part );
				$css_target = $out( 'own-' . $part );
				$router->copy_target( [
					'heading' => self::HEADING,
					'description' => self::DESCRIPTION,
					'button' => self::BUTTON,
				][ $part ], $css_target );
				$router->merge_target( $target, $css_target );

				// The hover fallback is filled per slide, after the slide's own button colors are in.
				if ( 'button' === $part ) {
					self::fill_button_hover( $router, $css_target );
				}

				if ( $last !== $part && 'button' !== $part ) {
					$router->copy_target( 'heading' === $part ? self::HEADING_GAP : self::DESCRIPTION_GAP, $css_target );
				}

				switch ( $part ) {
					case 'heading':
						$contents[] = in_array( $heading_tag, Heading_Mapper::TAGS, true ) && 'span' !== $heading_tag
							? $context->make_node( 'e-heading', [
								'title' => $text,
								'tag' => $heading_tag,
							], $router->css( $css_target ) )
							: $context->make_node( 'e-paragraph', [
								'paragraph' => $text,
								'tag' => 'p',
							], $router->css( $css_target ) );
						break;
					case 'description':
						$contents[] = $context->make_node( 'e-paragraph', [
							'paragraph' => $text,
							'tag' => 'p',
						], $router->css( $css_target ) );
						break;
					case 'button':
						$contents[] = $context->make_node( 'e-button', [
							'text' => $text,
							'link' => $link_on_button ? $link : null,
						], $router->css( $css_target ) );
						break;
				}
			}

			$contents_target = $out( 'own-contents' );
			$router->copy_target( self::CONTENTS, $contents_target );
			$router->merge_target( $own( 'contents' ), $contents_target );

			// A slide-level link goes on the content box; a slide with no content has nowhere to carry it.
			if ( $link && ! $link_on_button ) {
				$context->note( $contents ? 'The slide link covers the slide content' : 'The slide link was left out: the slide has no content' );
			}

			$slide_nodes[] = $contents ? [
				Conversion_Context::named( $context->make_node( 'e-flexbox', [
					'link' => $link && ! $link_on_button ? $link : null,
				], $router->css( $contents_target ), $contents ), 'Content' ),
			] : [];

			$slide_names[] = '' !== trim( wp_strip_all_tags( $parts['heading'] ?? '' ) ) ? $parts['heading'] : sprintf( 'Slide %d', $index + 1 );
		}

		$css['slide'] = $slide_css;
		$is_on = fn( string $key ) => 'yes' === (string) ( $settings[ $key ] ?? 'yes' );
		$one = [
			Legacy_Css_Collector::DESKTOP => 1,
			'tablet' => 1,
			'mobile' => 1,
		];

		return [
			Carousel_Builder::build( $context, $slide_nodes, [
				'slides_per_view' => $one,
				'slides_to_scroll' => $one,
				'autoplay' => $is_on( 'autoplay' ),
				'autoplay_delay' => $settings['autoplay_speed'] ?? 5000,
				'pause_on_hover' => $is_on( 'pause_on_hover' ),
				'pause_on_interaction' => $is_on( 'pause_on_interaction' ),
				'loop' => $is_on( 'infinite' ),
				'speed' => $settings['transition_speed'] ?? 500,
				'fade' => $fade,
				'arrows' => in_array( $navigation, [ 'both', 'arrows' ], true ),
				'dots' => in_array( $navigation, [ 'both', 'dots' ], true ),
				'name' => (string) ( $settings['slides_name'] ?? '' ),
				'slide_names' => $slide_names,
			], $css, $node['id'] ?? null ),
		];
	}

	/**
	 * `slides/frontend.scss`: a 400px slide painted by its background, the content in a flex box with 50px padding
	 * (30px on mobile) placed by the position settings, white text, a 35px bold heading, 17px description and an
	 * outlined white button, 30px apart (15px on mobile).
	 */
	private function add_legacy_defaults( Style_Router $router, array $settings ): void {
		$slide = Carousel_Builder::SLIDE;

		$router->rewrite( $slide, 'transition-duration', fn() => [] );
		$router->add_default( $slide, 'height', '400px' );
		$router->set( $slide, 'display', 'flex' );
		$router->set( $slide, 'flex-direction', 'row' );
		$router->set( $slide, 'overflow', 'hidden' );
		$router->add_default( $slide, 'background-size', 'cover' );
		$router->set( $slide, 'color', '#ffffff' );

		$router->add_default( self::INNER, 'padding', '50px' );
		$router->add_default( self::INNER, 'padding', '30px', 'mobile' );
		$router->add_default( self::INNER, 'align-items', [
			'top' => 'flex-start',
			'bottom' => 'flex-end',
		][ $settings['slides_vertical_position'] ?? 'middle' ] ?? 'center' );
		$router->add_default( self::INNER, 'justify-content', [
			'left' => 'flex-start',
			'right' => 'flex-end',
		][ $settings['slides_horizontal_position'] ?? 'center' ] ?? 'center' );
		$router->add_default( self::INNER, 'text-align', 'center' );
		$router->merge_target( self::INNER, $slide );

		$router->set( self::CONTENTS, 'display', 'flex' );
		$router->set( self::CONTENTS, 'flex-direction', 'column' );
		$router->set( self::CONTENTS, 'width', 'auto' );
		$router->add_default( self::CONTENTS, 'max-width', '66%' );

		$router->add_default( self::HEADING, 'font-size', '35px' );
		$router->add_default( self::HEADING, 'font-size', '23px', 'mobile' );
		$router->add_default( self::HEADING, 'font-weight', '700' );
		$router->add_default( self::HEADING, 'line-height', '1' );
		$router->add_default( self::HEADING_GAP, 'margin-bottom', '30px' );
		$router->add_default( self::HEADING_GAP, 'margin-bottom', '15px', 'mobile' );

		$router->add_default( self::DESCRIPTION, 'font-size', '17px' );
		$router->add_default( self::DESCRIPTION, 'font-size', '13px', 'mobile' );
		$router->add_default( self::DESCRIPTION, 'line-height', '1.4' );
		$router->add_default( self::DESCRIPTION_GAP, 'margin-bottom', '30px' );
		$router->add_default( self::DESCRIPTION_GAP, 'margin-bottom', '15px', 'mobile' );

		[ $font_size, $padding, $radius ] = Button_Mapper::BUTTON_SIZES[ $settings['button_size'] ?? 'sm' ] ?? Button_Mapper::BUTTON_SIZES['sm'];
		$router->add_default( self::BUTTON, 'font-size', $font_size );
		$router->add_default( self::BUTTON, 'padding', $padding );
		$router->add_default( self::BUTTON, 'border-radius', $radius );
		$router->add_default( self::BUTTON, 'border-style', 'solid' );
		$router->add_default( self::BUTTON, 'border-width', '2px' );
		$router->add_default( self::BUTTON, 'border-color', '#ffffff' );
		$router->add_default( self::BUTTON, 'color', '#ffffff' );
		$router->add_default( self::BUTTON, 'background-color', 'transparent' );
		$router->rewrite( self::BUTTON, 'transition-duration', fn() => [] );
	}

	/**
	 * Legacy's hover keeps the button's own colors; the atomic button has hover colors of its own. Filled per slide,
	 * once the slide's own colors (custom_style) are merged in, so a hover doesn't flip them back to the widget's.
	 */
	private static function fill_button_hover( Style_Router $router, string $target ): void {
		$hover = $router->get_target( $target )[ Legacy_Css_Collector::DESKTOP ][ Style_Router::STATE_HOVER ] ?? [];

		foreach ( [ 'color', 'background-color', 'border-color' ] as $property ) {
			$value = $router->get( $target, $property );

			if ( empty( $hover[ $property ] ) && null !== $value ) {
				$router->set( $target, $property, $value, Legacy_Css_Collector::DESKTOP, Style_Router::STATE_HOVER );
			}
		}
	}

	/**
	 * The legacy overlay is a colored layer over the background image; atomic has no such layer, so it becomes a
	 * flat gradient on top of the image (as the container mapper does). The blend mode is left out.
	 */
	private function overlay_to_background_layer( Style_Router $router, string $slide, string $overlay, Conversion_Context $context ): void {
		$layers = $router->get_target( $overlay );
		$router->remove_target( $overlay );

		if ( ! $layers ) {
			return;
		}

		$desktop = $layers[ Legacy_Css_Collector::DESKTOP ][''] ?? [];

		if ( ! empty( $desktop['mix-blend-mode'] ) && 'normal' !== $desktop['mix-blend-mode'] ) {
			$context->note( 'The overlay blend mode was left out' );
		}

		$color = $desktop['background-color'] ?? '';

		if ( '' === $color ) {
			return;
		}

		$image = $router->get( $slide, 'background-image' );
		$layer = "linear-gradient($color, $color)";

		$router->set( $slide, 'background-image', $image ? "$layer, $image" : $layer );
	}
}
