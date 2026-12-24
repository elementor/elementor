<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The Pro media carousel's "Carousel" skin becomes the atomic carousel with one e-image per slide, cropped to the
 * slide height as the legacy background image is. The slideshow (thumbnail strip) and coverflow skins, video slides
 * and the fraction or progress-bar pagination have no atomic equivalent, so those carousels stay legacy.
 */
class Media_Carousel_Mapper extends Widget_Mapper_Base {
	const MAIN = 'main';
	const IMAGE = 'image';

	public function get_legacy_type(): string {
		return 'media-carousel';
	}

	protected function get_selector_routes(): array {
		return array_merge( [
			' .elementor-main-swiper .swiper-slide' => self::base( Carousel_Builder::SLIDE ),
			' .elementor-main-swiper' => self::base( self::MAIN ),
			// The height and the image fit controls: exact keys, since the thumbnails pattern below would drop them.
			' .elementor-main-swiper:not(.elementor-thumbnails-swiper)' => self::base( self::MAIN ),
			' .elementor-main-swiper:not(.elementor-thumbnails-swiper) .elementor-carousel-image' => self::base( self::IMAGE ),
			'~elementor-carousel-image-overlay' => false,
			// Styles of the other skins and of the lightbox, which this skin doesn't render.
			'~elementor-skin-(slideshow|coverflow)|elementor-thumbnails-swiper|elementor-lightbox' => false,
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
		$skin = (string) ( $settings['skin'] ?? 'carousel' );

		if ( 'carousel' !== $skin ) {
			$context->note( sprintf( 'The "%s" skin has no atomic equivalent', $skin ) );

			return null;
		}

		$slides = (array) ( $settings['slides'] ?? [] );

		foreach ( $slides as $slide ) {
			if ( 'video' === ( $slide['type'] ?? 'image' ) ) {
				$context->note( 'Video slides have no atomic equivalent' );

				return null;
			}
		}

		$pagination = (string) ( $settings['pagination'] ?? 'bullets' );

		if ( ! in_array( $pagination, [ '', 'bullets' ], true ) ) {
			$context->note( sprintf( 'The "%s" pagination has no atomic equivalent', $pagination ) );

			return null;
		}

		$slides = array_values( array_filter( $slides, fn( $slide ) => ! empty( $slide['image']['id'] ) || ! empty( $slide['image']['url'] ) ) );

		if ( ! $slides ) {
			$context->note( 'The carousel has no images' );

			return null;
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		if ( ! empty( $settings['overlay'] ) ) {
			$context->note( 'The hover overlay was left out' );
		}

		$effect = (string) ( $settings['effect'] ?? 'slide' );

		if ( ! in_array( $effect, [ 'slide', 'fade' ], true ) ) {
			$context->note( sprintf( 'The "%s" effect became a slide', $effect ) );
			$effect = 'slide';
		}

		// The image fills the slide, which is as tall as `.elementor-main-swiper` (230px unless set); `width` sizes the
		// whole carousel.
		$router->add_default( self::MAIN, 'height', '230px' );

		// The dots below the slides take 30px of that height.
		$strip = 'bullets' === $pagination && 'inside' !== ( $settings['pagination_position'] ?? 'outside' ) && count( $slides ) > 1;

		foreach ( Carousel_Builder::BREAKPOINTS as $breakpoint ) {
			$height = $router->get( self::MAIN, 'height', $breakpoint );

			if ( $height ) {
				$router->set( self::IMAGE, 'height', $strip ? 'calc(' . $height . ' - 30px)' : $height, $breakpoint );
			}

			$width = $router->get( self::MAIN, 'width', $breakpoint );

			if ( $width ) {
				$router->set( self::ROOT, 'width', $width, $breakpoint );
			}
		}

		$router->rewrite( self::IMAGE, 'background-size', fn( $value ) => [ 'object-fit' => 'auto' === $value ? 'none' : $value ] );
		$router->add_default( self::IMAGE, 'object-fit', 'cover' );
		$router->add_default( self::IMAGE, 'object-position', 'center center' );
		$router->add_default( self::IMAGE, 'width', '100%' );

		if ( $router->has( Carousel_Builder::SLIDE, 'border-radius' ) ) {
			$router->add_default( Carousel_Builder::SLIDE, 'overflow', 'hidden' );
		}

		$count = count( $slides );
		$fade = 'fade' === $effect;
		$per_view = array_map( fn( $value ) => $fade ? 1 : min( $count, $value ), Carousel_Builder::slides_per_view( $settings, 'slides_per_view', 3 ) );
		$gaps = Carousel_Builder::cascade( $settings, 'space_between', 10 );

		$css = Carousel_Builder::swiper_css( $router, self::ROOT, [
			'gaps' => $fade ? array_map( fn() => 0, $gaps ) : $gaps,
			'dots_inside' => 'inside' === ( $settings['pagination_position'] ?? 'outside' ),
			'dot_gap' => $settings['pagination_gap'] ?? null,
			'arrow_size' => '20px',
		] );

		$size = (string) ( $settings['image_size_size'] ?? 'full' );
		$has_lightbox = false;
		$slide_nodes = [];

		foreach ( $slides as $slide ) {
			$link_type = (string) ( $slide['image_link_to_type'] ?? '' );
			$has_lightbox = $has_lightbox || 'file' === $link_type;

			$slide_nodes[] = [
				$context->make_node( 'e-image', [
					'image' => [
						'src' => ! empty( $slide['image']['id'] ) ? [ 'id' => (int) $slide['image']['id'] ] : [ 'url' => (string) $slide['image']['url'] ],
						'size' => $size,
					],
					'link' => self::slide_link( $link_type, $slide ),
				], $router->css( self::IMAGE ) ),
			];
		}

		if ( $has_lightbox ) {
			$context->note( 'The lightbox was left out: the images link to their files' );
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
			], $css, $node['id'] ?? null ),
		];
	}

	private static function slide_link( string $type, array $slide ): ?array {
		if ( 'custom' === $type ) {
			return self::link( $slide['image_link_to'] ?? null );
		}

		if ( 'file' === $type ) {
			$url = ! empty( $slide['image']['id'] ) ? wp_get_attachment_url( (int) $slide['image']['id'] ) : ( $slide['image']['url'] ?? '' );

			return $url ? self::link( [ 'url' => $url ] ) : null;
		}

		return null;
	}
}
