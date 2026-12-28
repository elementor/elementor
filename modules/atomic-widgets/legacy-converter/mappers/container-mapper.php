<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A legacy flex container writes CSS variables that `_container.scss` reads. A full-width one is a single box and
 * becomes one `e-flexbox`; a boxed one is two boxes (the outer one with the background and padding, `.e-con-inner`
 * with the max width and the flex layout) and becomes an `e-flexbox` inside an `e-flexbox`.
 *
 * The legacy defaults come from the stylesheet, not the settings, so they're written out explicitly here.
 *
 * A background video makes the container an `e-background-video` (a flex container that plays a video behind its
 * `e-background-video-content`). A background slideshow has no atomic container: it becomes a fade carousel of
 * image slides laid under the content, with the container as the stacking context the slides paint in.
 */
class Container_Mapper implements Element_Mapper {
	const OUTER = 'outer';
	const OVERLAY = 'overlay';
	const DEFAULT_OVERLAY_OPACITY = '0.5';
	const INNER = 'inner';

	const DEFAULT_CONTENT_WIDTH = '1140px';
	const DEFAULT_GAP = '20px';

	public function get_legacy_type(): string {
		return 'container';
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];

		if ( 'grid' === ( $settings['container_type'] ?? 'flex' ) ) {
			$context->note( 'Grid containers are not converted yet' );
			return null;
		}

		$instance = $context->create_legacy_instance( $node );

		if ( ! $instance ) {
			return null;
		}

		$router = new Style_Router( self::selector_routes(), self::variable_routes() );
		$router->route( Legacy_Css_Collector::collect( $instance ) );
		$router->compose_transforms( self::OUTER );
		$router->reset_below_wider_only( self::OUTER, [
			'width' => '100%',
			'background-attachment' => 'scroll',
		] );

		foreach ( $router->get_dropped() as $dropped ) {
			$context->note( 'Style not converted: ' . $dropped );
		}

		self::overlay_to_background_layer( $router, $context );

		$background = (string) ( $settings['background_background'] ?? '' );
		$slideshow = 'slideshow' === $background ? self::slideshow_carousel( $settings, $router, $context ) : null;
		$video = 'video' === $background ? self::video_settings( $settings, $context ) : null;

		$router->complete_background_layers( self::OUTER );
		$router->gaps_to_shorthand( self::INNER, self::DEFAULT_GAP );
		self::add_legacy_defaults( $router );

		$is_boxed = 'boxed' === ( $settings['content_width'] ?? ( empty( $node['isInner'] ) ? 'boxed' : 'full' ) );
		$outer_settings = self::tag_and_link( $settings, $context );

		if ( $video ) {
			return [ self::background_video( $node, $children, $settings, $outer_settings, $video, $is_boxed, $router, $context ) ];
		}

		if ( ! $is_boxed ) {
			$router->merge_target( self::INNER, self::OUTER );
			$children = $slideshow ? array_merge( [ $slideshow ], $children ) : $children;

			return [
				$context->make_node( 'e-flexbox', $outer_settings, $router->css( self::OUTER ), $children, $node['id'] ?? null ),
			];
		}

		self::add_boxed_defaults( $router, $settings );

		$inner = $context->make_node( 'e-flexbox', [], $router->css( self::INNER ), $children );
		$outer_children = $slideshow ? [ $slideshow, $inner ] : [ $inner ];

		return [
			$context->make_node( 'e-flexbox', $outer_settings, $router->css( self::OUTER ), $outer_children, $node['id'] ?? null ),
		];
	}

	/**
	 * The legacy slideshow is a Swiper of one slide per gallery image under the content, fading (or sliding) on a
	 * timer. The atomic carousel does the same with `transition_type: fade`; laid over the whole container at
	 * `z-index: -1` it paints above the container's background and under its content, so the container must be a
	 * stacking context. The color overlay, which legacy paints over the slides, becomes the top layer of every
	 * slide. The Ken Burns zoom has no atomic equivalent.
	 *
	 * @return array|null The carousel node, or null when there is nothing to show or no carousel to show it in.
	 */
	private static function slideshow_carousel( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$images = array_values( array_filter(
			(array) ( $settings['background_slideshow_gallery'] ?? [] ),
			fn( $image ) => is_array( $image ) && ( ! empty( $image['id'] ) || ! empty( $image['url'] ) )
		) );

		if ( ! $images ) {
			return null;
		}

		if ( ! Carousel_Builder::is_available() ) {
			$context->note( 'The background slideshow was left out: the atomic carousel needs Elementor Pro' );

			return null;
		}

		$overlay = $router->get( self::OUTER, 'background-image' );
		$router->rewrite( self::OUTER, 'background-image', fn() => [] );

		$breakpoints = [
			'' => Legacy_Css_Collector::DESKTOP,
			'_tablet' => 'tablet',
			'_mobile' => 'mobile',
		];

		$slide_css = [];

		foreach ( $images as $index => $image ) {
			$target = 'slide-' . $index;
			$url = ! empty( $image['id'] ) ? wp_get_attachment_image_url( (int) $image['id'], 'full' ) : '';
			$url = $url ? $url : (string) ( $image['url'] ?? '' );
			$layer = 'url("' . esc_url_raw( $url ) . '")';

			$router->set( $target, 'height', '100%' );

			// An atomic background layer is the image with its size and position: a breakpoint that changes
			// either repeats the whole layer.
			foreach ( $breakpoints as $suffix => $breakpoint ) {
				$size = (string) ( $settings[ 'background_slideshow_background_size' . $suffix ] ?? '' );
				$position = (string) ( $settings[ 'background_slideshow_background_position' . $suffix ] ?? '' );

				if ( Legacy_Css_Collector::DESKTOP !== $breakpoint && '' === $size && '' === $position ) {
					continue;
				}

				$router->set( $target, 'background-image', $overlay ? "$overlay, $layer" : $layer, $breakpoint );
				$router->set( $target, 'background-repeat', 'no-repeat', $breakpoint );
				$router->set( $target, 'background-size', '' !== $size ? $size : 'cover', $breakpoint );
				$router->set( $target, 'background-position', '' !== $position ? $position : 'center center', $breakpoint );
			}

			$slide_css[] = $router->css( $target );
		}

		if ( 'yes' === ( $settings['background_slideshow_ken_burns'] ?? '' ) ) {
			$context->note( 'The Ken Burns zoom of the background slideshow was left out' );
		}

		$router->add_default( self::OUTER, 'position', 'relative' );
		$router->add_default( self::OUTER, 'z-index', '0' );

		$options = [
			'slides_per_view' => [ Legacy_Css_Collector::DESKTOP => 1 ],
			'slides_to_scroll' => [ Legacy_Css_Collector::DESKTOP => 1 ],
			'autoplay' => true,
			'autoplay_delay' => $settings['background_slideshow_slide_duration'] ?? 5000,
			'pause_on_hover' => false,
			'pause_on_interaction' => false,
			'loop' => 'yes' === ( $settings['background_slideshow_loop'] ?? 'yes' ),
			'speed' => $settings['background_slideshow_transition_duration'] ?? 500,
			'fade' => 'fade' === ( $settings['background_slideshow_slide_transition'] ?? 'fade' ),
			'arrows' => false,
			'dots' => false,
		];

		$css = [
			'root' => 'position: absolute; top: 0px; left: 0px; width: 100%; height: 100%; z-index: -1; pointer-events: none;',
			'viewport' => 'height: 100%;',
			'track' => 'height: 100%;',
			'slide' => $slide_css,
		];

		$carousel = Carousel_Builder::build( $context, array_fill( 0, count( $images ), [] ), $options, $css );

		return Conversion_Context::named( $carousel, 'Background slideshow' );
	}

	/**
	 * The atomic background video plays an uploaded video file, muted, behind its content. YouTube and Vimeo
	 * backgrounds stay out (the container keeps its fallback image), and so does the legacy "play on mobile"
	 * switch: the atomic video plays everywhere.
	 *
	 * @return array|null The plain `e-background-video` settings, or null to stay a flexbox.
	 */
	private static function video_settings( array $settings, Conversion_Context $context ): ?array {
		$url = trim( (string) ( $settings['background_video_link'] ?? '' ) );

		if ( '' === $url ) {
			return null;
		}

		if ( ! Conversion_Context::has_type( 'e-background-video' ) || ! Conversion_Context::has_type( 'e-background-video-content' ) ) {
			$context->note( 'The background video was left out: the atomic background video is not available' );

			return null;
		}

		if ( preg_match( '~(youtube\.com|youtu\.be|vimeo\.com)~i', $url ) ) {
			$context->note( 'The background video was left out: the atomic background video plays only uploaded video files' );

			return null;
		}

		if ( 'yes' !== ( $settings['background_play_on_mobile'] ?? '' ) ) {
			$context->note( 'The background video also plays on mobile' );
		}

		$video = [
			'source' => [
				'$$type' => 'video-src',
				'value' => [
					'id' => null,
					'url' => [
						'$$type' => 'url',
						'value' => $url,
					],
				],
			],
			'autoplay' => true,
			'mute' => true,
			'loop' => 'yes' !== ( $settings['background_play_once'] ?? '' ),
			'show_controls' => false,
		];

		foreach ( [
			'background_video_start' => 'start_time',
			'background_video_end' => 'end_time',
		] as $legacy => $prop ) {
			if ( is_numeric( $settings[ $legacy ] ?? null ) ) {
				$video[ $prop ] = (int) $settings[ $legacy ];
			}
		}

		return $video;
	}

	/**
	 * `e-background-video` › `e-background-video-content` › the children: the outer box keeps the padding, the
	 * fallback image and the min height, the content box (already a flex column at `z-index: 1`, growing to fill)
	 * takes the flex layout and, when boxed, the content width.
	 */
	private static function background_video( array $node, array $children, array $settings, array $outer_settings, array $video, bool $is_boxed, Style_Router $router, Conversion_Context $context ): array {
		if ( $is_boxed ) {
			self::add_boxed_defaults( $router, $settings );
		}

		if ( 'a' === ( $outer_settings['tag'] ?? '' ) ) {
			$context->note( 'The container link was left out: the background video has no link' );
			$outer_settings = [ 'tag' => 'div' ];
		}

		$content = Conversion_Context::named(
			$context->make_node( 'e-background-video-content', [], $router->css( self::INNER ), $children ),
			'Content Area'
		);

		return $context->make_node( 'e-background-video', array_merge( $outer_settings, $video ), $router->css( self::OUTER ), [ $content ], $node['id'] ?? null );
	}

	/**
	 * The HTML tag, and the link when the legacy container is one (`html_tag: a` with a URL). A link tag without a
	 * URL is a plain box: an `<a>` with nothing to open.
	 */
	private static function tag_and_link( array $settings, Conversion_Context $context ): array {
		$tag = (string) ( $settings['html_tag'] ?? '' );

		if ( 'a' !== $tag ) {
			return [ 'tag' => $tag ];
		}

		$link = Widget_Mapper_Base::link( $settings['link'] ?? null );

		if ( null === $link ) {
			return [ 'tag' => 'div' ];
		}

		if ( ! empty( $settings['link']['url'] ) && preg_match( '/^\[elementor-tag/', (string) $settings['link']['url'] ) ) {
			$context->note( 'The dynamic container link was left out' );

			return [ 'tag' => 'div' ];
		}

		return [
			'tag' => 'a',
			'link' => $link,
		];
	}

	private static function selector_routes(): array {
		$outer = [
			'target' => self::OUTER,
			'state' => null,
		];

		$hover = [
			'target' => self::OUTER,
			'state' => Style_Router::STATE_HOVER,
		];

		return [
			'' => $outer,
			'.elementor-element' => $outer,
			'.e-con' => $outer,
			':hover' => $hover,
			Style_Router::NOT_MOTION_EFFECTS => $outer,
			Style_Router::MOTION_EFFECTS_LAYER => false,
			'::before' => [
				'target' => self::OVERLAY,
				'state' => null,
			],
			':hover::before' => [
				'target' => self::OVERLAY,
				'state' => Style_Router::STATE_HOVER,
			],
			// The same overlay again, for a background video or slideshow and for motion effects.
			' > .elementor-background-video-container::before' => false,
			' > .e-con-inner > .elementor-background-video-container::before' => false,
			' > .elementor-background-slideshow::before' => false,
			' > .e-con-inner > .elementor-background-slideshow::before' => false,
			// The slides' size and position are read from the settings.
			' .elementor-background-slideshow__slide__image' => false,
			' > .elementor-motion-effects-container > .elementor-motion-effects-layer::before' => false,
			' > .e-con-inner' => [
				'target' => self::INNER,
				'state' => null,
			],
		];
	}

	/**
	 * Every variable `_container.scss` reads, and the box that reads it.
	 */
	private static function variable_routes(): array {
		$to = fn( string $target, string $property ) => [
			'target' => $target,
			'property' => $property,
		];

		return array_merge( Style_Router::common_item_variables( self::OUTER ), [
			// A container writes these for the widgets inside it (per its direction), not for itself.
			'--container-widget-width' => false,
			'--container-widget-height' => false,
			'--container-widget-flex-grow' => false,
			'--container-widget-align-self' => false,
			'--display' => $to( self::OUTER, 'display' ),
			'--flex-direction' => $to( self::INNER, 'flex-direction' ),
			'--flex-wrap' => $to( self::INNER, 'flex-wrap' ),
			'--flex-wrap-mobile' => [
				'target' => self::INNER,
				'property' => 'flex-wrap',
				'breakpoint' => 'mobile',
			],
			'--justify-content' => $to( self::INNER, 'justify-content' ),
			'--align-items' => $to( self::INNER, 'align-items' ),
			'--align-content' => $to( self::INNER, 'align-content' ),
			'--row-gap' => $to( self::INNER, 'row-gap' ),
			'--column-gap' => $to( self::INNER, 'column-gap' ),
			'--gap' => false,
			'--content-width' => $to( self::INNER, 'max-width' ),
			'--text-align' => $to( self::INNER, 'text-align' ),
			'--width' => $to( self::OUTER, 'width' ),
			'--min-height' => $to( self::OUTER, 'min-height' ),
			'--height' => $to( self::OUTER, 'height' ),
			'--padding-top' => $to( self::OUTER, 'padding-top' ),
			'--padding-right' => $to( self::OUTER, 'padding-right' ),
			'--padding-bottom' => $to( self::OUTER, 'padding-bottom' ),
			'--padding-left' => $to( self::OUTER, 'padding-left' ),
			'--margin-top' => $to( self::OUTER, 'margin-top' ),
			'--margin-right' => $to( self::OUTER, 'margin-right' ),
			'--margin-bottom' => $to( self::OUTER, 'margin-bottom' ),
			'--margin-left' => $to( self::OUTER, 'margin-left' ),
			'--border-radius' => $to( self::OUTER, 'border-radius' ),
			'--border-top-width' => $to( self::OUTER, 'border-top-width' ),
			'--border-right-width' => $to( self::OUTER, 'border-right-width' ),
			'--border-bottom-width' => $to( self::OUTER, 'border-bottom-width' ),
			'--border-left-width' => $to( self::OUTER, 'border-left-width' ),
			'--border-style' => $to( self::OUTER, 'border-style' ),
			'--border-color' => $to( self::OUTER, 'border-color' ),
			'--position' => $to( self::OUTER, 'position' ),
			'--z-index' => $to( self::OUTER, 'z-index' ),
			'--overflow' => $to( self::OUTER, 'overflow' ),
			'--background-transition' => false,
			'--overlay-opacity' => $to( self::OVERLAY, 'opacity' ),
			'--background-overlay' => false,
			'--overlay-mix-blend-mode' => false,
			'--border-transition' => false,
			'--overlay-transition' => false,
		] );
	}

	/**
	 * The legacy gap control writes `--row-gap` and `--column-gap`; the atomic gap prop is one value.
	 */
	private static function add_legacy_defaults( Style_Router $router ): void {
		$router->add_default( self::INNER, 'flex-direction', 'column' );
		$router->add_default( self::INNER, 'gap', self::DEFAULT_GAP . ' ' . self::DEFAULT_GAP );
		$router->add_default( self::OUTER, 'width', '100%' );
		$router->add_default( self::OUTER, 'min-width', '0px' );
	}

	/**
	 * The outer box stacks its one child and keeps the padding; the inner box is the content width, centered.
	 */
	private static function add_boxed_defaults( Style_Router $router, array $settings ): void {
		$router->add_default( self::OUTER, 'flex-direction', 'column' );
		$router->add_default( self::INNER, 'max-width', self::content_width( $settings ) );
		$router->add_default( self::INNER, 'width', '100%' );
		$router->add_default( self::INNER, 'margin-left', 'auto' );
		$router->add_default( self::INNER, 'margin-right', 'auto' );
		$router->add_default( self::INNER, 'padding', '0px' );
		$router->add_default( self::INNER, 'flex-grow', '1' );
	}

	private static function content_width( array $settings ): string {
		$boxed = $settings['boxed_width'] ?? null;

		if ( is_array( $boxed ) && isset( $boxed['size'] ) && '' !== $boxed['size'] ) {
			return $boxed['size'] . ( $boxed['unit'] ?? 'px' );
		}

		$kit_width = Plugin::$instance->kits_manager->get_current_settings( 'container_width' );

		if ( is_array( $kit_width ) && ! empty( $kit_width['size'] ) ) {
			return $kit_width['size'] . ( $kit_width['unit'] ?? 'px' );
		}

		return self::DEFAULT_CONTENT_WIDTH;
	}

	/**
	 * Legacy paints the background overlay on a `::before` layer with its own opacity. Atomic styles have no such
	 * layer, so a color overlay becomes the top background layer, a flat gradient in that color with the opacity
	 * folded in, over the container's own background image.
	 */
	private static function overlay_to_background_layer( Style_Router $router, Conversion_Context $context ): void {
		$overlay = $router->get_target( self::OVERLAY );
		$router->remove_target( self::OVERLAY );

		if ( ! $overlay ) {
			return;
		}

		$desktop = $overlay[ Legacy_Css_Collector::DESKTOP ][''] ?? [];
		$outer = $router->get_target( self::OUTER );
		$desktop_image = $outer[ Legacy_Css_Collector::DESKTOP ]['']['background-image'] ?? null;

		foreach ( $overlay as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				if ( ! empty( $declarations['background-image'] ) ) {
					$context->note( 'The image or gradient background overlay was left out' );
					continue;
				}

				$color = $declarations['background-color'] ?? ( $desktop['background-color'] ?? null );

				if ( ! $color ) {
					continue;
				}

				$opacity = $declarations['opacity'] ?? ( $desktop['opacity'] ?? self::DEFAULT_OVERLAY_OPACITY );
				$rgba = self::with_opacity( $color, (float) $opacity );

				if ( ! $rgba ) {
					$context->note( 'The background overlay color was left out: ' . $color );
					continue;
				}

				$image = $outer[ $breakpoint ][ $state ]['background-image'] ?? $desktop_image;
				$layer = "linear-gradient($rgba, $rgba)";

				$router->set( self::OUTER, 'background-image', $image ? "$layer, $image" : $layer, $breakpoint, $state );
			}
		}
	}

	/**
	 * `#000` / `#000000` / `#00000080` / `rgb()` / `rgba()` with an extra opacity, as `rgba()`; null otherwise.
	 */
	public static function with_opacity( string $color, float $opacity ): ?string {
		$color = strtolower( trim( $color ) );
		$alpha = 1.0;

		if ( preg_match( '/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/', $color, $matches ) ) {
			$hex = $matches[1];

			if ( strlen( $hex ) <= 4 ) {
				$hex = implode( '', array_map( fn( $char ) => $char . $char, str_split( $hex ) ) );
			}

			$rgb = array_map( 'hexdec', str_split( substr( $hex, 0, 6 ), 2 ) );
			$alpha = 8 === strlen( $hex ) ? hexdec( substr( $hex, 6, 2 ) ) / 255 : 1.0;
		} elseif ( preg_match( '/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,\/]+([\d.]+%?))?\s*\)$/', $color, $matches ) ) {
			$rgb = [ (float) $matches[1], (float) $matches[2], (float) $matches[3] ];

			if ( isset( $matches[4] ) ) {
				$alpha = '%' === substr( $matches[4], -1 ) ? (float) $matches[4] / 100 : (float) $matches[4];
			}
		} else {
			return null;
		}

		$alpha = round( max( 0, min( 1, $alpha * $opacity ) ), 3 );

		return sprintf( 'rgba(%d, %d, %d, %s)', $rgb[0], $rgb[1], $rgb[2], $alpha );
	}
}
