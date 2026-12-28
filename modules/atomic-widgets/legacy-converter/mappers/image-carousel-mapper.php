<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The image carousel becomes the Pro atomic carousel with one e-image (and its caption) per slide. Without Pro's
 * carousel it stays legacy. The lightbox has no atomic equivalent: "Media file" links open the image itself.
 */
class Image_Carousel_Mapper extends Widget_Mapper_Base {
	const IMAGE = 'image';
	const CAPTION = 'caption';

	public function get_legacy_type(): string {
		return 'image-carousel';
	}

	protected function get_selector_routes(): array {
		return array_merge( Carousel_Builder::swiper_routes(), [
			'~swiper-slide-image' => self::base( self::IMAGE ),
			'~elementor-image-carousel-caption' => self::base( self::CAPTION ),
		] );
	}

	protected function get_variable_routes(): array {
		return array_merge( parent::get_variable_routes(), Carousel_Builder::swiper_variables(), [
			// The slide count comes from the settings.
			'--e-image-carousel-slides-to-show' => false,
		] );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		if ( ! Carousel_Builder::is_available() ) {
			$context->note( 'The atomic carousel needs Elementor Pro' );

			return null;
		}

		$instance = $context->create_legacy_instance( $node );
		$settings = $instance ? $instance->get_settings() : ( $node['settings'] ?? [] );
		$images = array_values( array_filter( (array) ( $settings['carousel'] ?? [] ), fn( $image ) => ! empty( $image['id'] ) || ! empty( $image['url'] ) ) );

		if ( ! $images ) {
			$context->note( 'The carousel has no images' );

			return null;
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$navigation = (string) ( $settings['navigation'] ?? 'both' );
		$single = 1 === Carousel_Builder::slides_per_view( $settings, 'slides_to_show', 3 )[ Legacy_Css_Collector::DESKTOP ];
		if ( 'yes' === ( $settings['image_stretch'] ?? '' ) ) {
			$router->add_default( self::IMAGE, 'width', '100%' );
		}

		$router->add_default( self::IMAGE, 'max-width', '100%' );
		$router->add_default( self::IMAGE, 'height', 'auto' );

		// The handler reads `image_spacing_custom` only when the spacing is "Custom"; otherwise the slides touch.
		$custom_gap = ! $single && 'custom' === ( $settings['image_spacing'] ?? '' );
		$gaps = array_map( fn( $gap ) => $custom_gap ? $gap : 0, Carousel_Builder::cascade( $settings, 'image_spacing_custom', 20 ) );

		$css = Carousel_Builder::swiper_css( $router, self::ROOT, [
			'gaps' => $gaps,
			'arrows_outside' => 'outside' === ( $settings['arrows_position'] ?? 'inside' ),
			'dots_inside' => 'inside' === ( $settings['dots_position'] ?? 'outside' ),
			'dot_gap' => $settings['dots_gap'] ?? null,
		] );

		$link_to = (string) ( $settings['link_to'] ?? 'none' );

		if ( 'file' === $link_to ) {
			$context->note( 'The lightbox was left out: the images link to their files' );
		}

		$caption_type = (string) ( $settings['caption_type'] ?? '' );
		$slides = [];

		foreach ( $images as $image ) {
			$slide = [
				$context->make_node( 'e-image', [
					'image' => [
						'src' => ! empty( $image['id'] ) ? [ 'id' => (int) $image['id'] ] : [ 'url' => (string) $image['url'] ],
						'size' => (string) ( $settings['thumbnail_size'] ?? 'full' ),
					],
					'link' => $this->image_link( $link_to, $settings, $image ),
				], $router->css( self::IMAGE ) ),
			];

			$caption = $caption_type ? self::caption( $caption_type, (int) ( $image['id'] ?? 0 ) ) : '';

			if ( '' !== $caption ) {
				$slide[] = $context->make_node( 'e-paragraph', [
					'paragraph' => $caption,
					'tag' => 'span',
				], $router->css( self::CAPTION ) );
			}

			$slides[] = $slide;
		}

		$is_on = fn( string $key, string $fallback = 'yes' ) => 'yes' === (string) ( $settings[ $key ] ?? $fallback );

		return [
			Carousel_Builder::build( $context, $slides, [
				'slides_per_view' => Carousel_Builder::slides_per_view( $settings, 'slides_to_show', 3 ),
				'slides_to_scroll' => Carousel_Builder::cascade( $settings, 'slides_to_scroll', 1 ),
				'autoplay' => $is_on( 'autoplay' ),
				'autoplay_delay' => $settings['autoplay_speed'] ?? 5000,
				'pause_on_hover' => $is_on( 'pause_on_hover' ),
				'pause_on_interaction' => $is_on( 'pause_on_interaction' ),
				'loop' => $is_on( 'infinite' ),
				'speed' => $settings['speed'] ?? 500,
				// Legacy applies the effect only to a one-slide carousel.
				'fade' => $single && 'fade' === ( $settings['effect'] ?? 'slide' ),
				'arrows' => in_array( $navigation, [ 'both', 'arrows' ], true ),
				'dots' => in_array( $navigation, [ 'both', 'dots' ], true ),
				'name' => (string) ( $settings['carousel_name'] ?? '' ),
			], $css, $node['id'] ?? null ),
		];
	}

	private function image_link( string $link_to, array $settings, array $image ): ?array {
		if ( 'custom' === $link_to ) {
			return self::link( $settings['link'] ?? null );
		}

		if ( 'file' === $link_to ) {
			$url = ! empty( $image['id'] ) ? wp_get_attachment_url( (int) $image['id'] ) : ( $image['url'] ?? '' );

			return $url ? self::link( [ 'url' => $url ] ) : null;
		}

		return null;
	}

	private static function caption( string $type, int $attachment_id ): string {
		if ( ! $attachment_id ) {
			return '';
		}

		$post = get_post( $attachment_id );

		if ( ! $post ) {
			return '';
		}

		return trim( (string) ( [
			'title' => $post->post_title,
			'caption' => $post->post_excerpt,
			'description' => $post->post_content,
		][ $type ] ?? '' ) );
	}
}
