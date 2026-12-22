<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Builds the Pro atomic carousel: e-carousel › e-carousel-viewport › e-carousel-container › e-carousel-slide, with
 * the arrows and the pagination next to the viewport. The legacy carousels (image, media, testimonial, slides) are
 * Swiper carousels with the same options, so their mappers only collect the slides and the options.
 */
class Carousel_Builder {
	const TYPE = 'e-carousel';

	const BREAKPOINTS = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];

	// Style targets for the parts of a legacy Swiper carousel.
	const TRACK = 'track';
	const SLIDE = 'slide';
	const ARROW = 'arrow';
	const ARROW_SVG = 'arrow_svg';
	const DOT = 'dot';
	const DOT_ALL = 'dot_all';
	const DOT_CURRENT = 'dot_current';

	/**
	 * Selector routes shared by the legacy Swiper carousels, most specific first: a `~` route matches in order.
	 */
	public static function swiper_routes(): array {
		$base = fn( string $target ) => [
			'target' => $target,
			'state' => null,
		];

		return [
			' .swiper-wrapper' => $base( self::TRACK ),
			'~swiper-button.* svg' => $base( self::ARROW_SVG ),
			'~elementor-swiper-button' => $base( self::ARROW ),
			'~swiper-pagination-bullet:not\(' => $base( self::DOT ),
			'~swiper-pagination-bullet-active' => $base( self::DOT_CURRENT ),
			'~swiper-pagination-bullet' => $base( self::DOT_ALL ),
			// Only bullets have an atomic equivalent; the mappers report the other pagination types.
			'~swiper-pagination-(fraction|progressbar)' => false,
		];
	}

	public static function swiper_variables(): array {
		return [
			// One gap on each side of a legacy bullet: the pagination's gap is set from the setting instead.
			'--swiper-pagination-bullet-horizontal-gap' => false,
			'--swiper-pagination-bullet-vertical-gap' => false,
		];
	}

	/**
	 * Swiper's look as atomic parts: arrows over the slides 10px from the edges (or beside them), 6px dots 12px apart
	 * and 11px above the bottom of a 30px strip under the slides (or over them), and the gap between slides.
	 *
	 * @param Style_Router $router The widget's routed legacy styles.
	 * @param string       $root   The widget's root target.
	 * @param array        $args   gaps (breakpoint → px), arrows_outside, dots_inside, dot_gap (a legacy size
	 *                             control), arrow_size (the default arrow size). build() also takes `slide` as an
	 *                             array of one CSS string per slide, and `slide_names` in its options.
	 * @return array CSS per part, for build().
	 */
	public static function swiper_css( Style_Router $router, string $root, array $args ): array {
		$router->add_default( $root, 'width', '100%' );

		foreach ( $args['gaps'] ?? [] as $breakpoint => $gap ) {
			$router->set( self::TRACK, 'column-gap', $gap . 'px', $breakpoint );
		}

		// `.swiper-wrapper { display: flex; align-items }` is the vertical alignment of the slides.
		$align = $router->get( self::TRACK, 'align-items' );
		$router->rewrite( self::TRACK, 'align-items', fn() => [] );
		$router->rewrite( self::TRACK, 'display', fn() => [] );

		foreach ( [
			'display' => 'flex',
			'flex-direction' => 'column',
			'align-items' => 'center',
			'padding' => '0px',
		] as $property => $value ) {
			$router->add_default( self::SLIDE, $property, $value );
		}

		if ( $align ) {
			$router->add_default( self::SLIDE, 'align-self', $align );
		}

		$arrow_size = $router->get( self::ARROW, 'font-size' ) ?? ( $args['arrow_size'] ?? '25px' );
		$router->rewrite( self::ARROW, 'font-size', fn() => [] );
		$router->rewrite( self::ARROW_SVG, 'fill', fn() => [] );
		$router->add_default( self::ARROW, 'color', '#eeeeeee6' );

		$arrows_outside = ! empty( $args['arrows_outside'] );
		$router->set( self::ARROW, 'padding', $arrows_outside ? '0px' : '0px 10px 0px 10px' );

		// `.swiper-pagination-bullet { background }` colors every dot and Swiper fades the idle ones to 0.2;
		// `.swiper-pagination-bullet-active` colors the current one, and `…:not(…-active) { opacity: 1 }` the idle.
		foreach ( [ self::DOT, self::DOT_ALL, self::DOT_CURRENT ] as $target ) {
			$router->rewrite( $target, 'background', fn( $value ) => [ 'background-color' => $value ] );
		}

		$all = $router->get( self::DOT_ALL, 'background-color' );
		$current = $router->get( self::DOT_CURRENT, 'background-color' ) ?? $all;

		if ( $all && ! $router->has( self::DOT, 'background-color' ) ) {
			$router->set( self::DOT, 'background-color', $all );
			$router->set( self::DOT, 'opacity', '0.2' );
		}

		$dot_size = $router->get( self::DOT_ALL, 'width' ) ?? '6px';

		foreach ( [ 'width', 'height', 'min-width', 'min-height' ] as $property ) {
			$router->add_default( self::DOT, $property, $dot_size );
		}

		$dot_gap = $args['dot_gap']['size'] ?? null;
		$dot_gap = is_numeric( $dot_gap ) ? ( 2 * $dot_gap ) . ( $args['dot_gap']['unit'] ?? 'px' ) : '12px';
		$strip_top = preg_match( '/^(\d+(?:\.\d+)?)px$/', $dot_size, $match ) ? max( 0, 30 - 11 - (float) $match[1] ) : 11;

		$pagination = 'gap: ' . $dot_gap . ';' . ( ! empty( $args['dots_inside'] )
			? ' grid-row: 1; grid-column: 1; align-self: end; z-index: 1; padding: 0px 0px 11px 0px;'
			: ' padding: ' . $strip_top . 'px 0px 11px 0px;' );

		return [
			'root' => $router->css( $root ),
			'viewport' => $arrows_outside ? 'width: auto; margin: 0px 30px 0px 30px;' : '',
			'track' => $router->css( self::TRACK ),
			'slide' => $router->css( self::SLIDE ),
			'arrow' => $router->css( self::ARROW ),
			'arrow_svg' => 'width: ' . $arrow_size . '; height: ' . $arrow_size . ';',
			'pagination' => $pagination,
			'dot' => $router->css( self::DOT ),
			'dot_active' => $current ? 'background-color: ' . $current . '; opacity: 1;' : '',
		];
	}

	/**
	 * The atomic carousel needs Pro with the carousel feature in its license.
	 */
	public static function is_available(): bool {
		return Conversion_Context::has_type( self::TYPE );
	}

	/**
	 * Slides per view per breakpoint, as the legacy Swiper handlers read them: an empty tablet shows 2 (1 when the
	 * desktop shows 1), an empty mobile 1, and any other empty breakpoint the next wider one.
	 *
	 * @return array<string, int>
	 */
	public static function slides_per_view( array $settings, string $key, int $desktop_default ): array {
		$number = fn( string $suffix, int $fallback ) => (int) ( $settings[ $key . $suffix ] ?? 0 ) > 0
			? (int) $settings[ $key . $suffix ]
			: $fallback;
		$desktop = $number( '', $desktop_default );
		$tablet = $number( '_tablet', 1 === $desktop ? 1 : 2 );
		$mobile = $number( '_mobile', 1 );

		return [
			Legacy_Css_Collector::DESKTOP => $desktop,
			'tablet' => $tablet,
			'mobile' => $mobile,
		];
	}

	/**
	 * A responsive legacy number (`slides_to_scroll`), each breakpoint falling back to the wider one.
	 *
	 * @return array<string, int>
	 */
	public static function cascade( array $settings, string $key, int $fallback ): array {
		$values = [];
		$last = $fallback;
		$suffixes = [
			'' => Legacy_Css_Collector::DESKTOP,
			'_tablet' => 'tablet',
			'_mobile' => 'mobile',
		];

		foreach ( $suffixes as $suffix => $breakpoint ) {
			$value = $settings[ $key . $suffix ] ?? '';
			$value = is_array( $value ) ? ( $value['size'] ?? '' ) : $value;
			$last = is_numeric( $value ) ? (int) $value : $last;
			$values[ $breakpoint ] = $last;
		}

		return $values;
	}

	/**
	 * @param Conversion_Context $context
	 * @param array              $slides  One list of atomic nodes per slide.
	 * @param array              $options slides_per_view, slides_to_scroll (breakpoint → int), autoplay,
	 *                                    autoplay_delay, pause_on_hover, pause_on_interaction, loop, speed, fade,
	 *                                    arrows, dots, name.
	 * @param array              $css     CSS per part: root, track (the slide gap is its `column-gap`), slide,
	 *                                    arrow, arrow_svg, pagination, dot, and dot_active (desktop declarations
	 *                                    only, for the selected dot).
	 * @param string|null        $id
	 */
	public static function build( Conversion_Context $context, array $slides, array $options, array $css, ?string $id = null ): array {
		$slide_nodes = [];

		foreach ( array_values( $slides ) as $index => $children ) {
			// One style for every slide, or one per slide (the Slides widget paints each slide's own background).
			$slide_css = is_array( $css['slide'] ?? null ) ? ( $css['slide'][ $index ] ?? '' ) : ( $css['slide'] ?? '' );

			$slide_nodes[] = Conversion_Context::named(
				$context->make_node( 'e-carousel-slide', [], $slide_css, $children ),
				$options['slide_names'][ $index ] ?? sprintf( 'Slide %d', $index + 1 )
			);
		}

		$children = [
			Conversion_Context::named( $context->make_node( 'e-carousel-viewport', [], $css['viewport'] ?? '', [
				Conversion_Context::named( $context->make_node( 'e-carousel-container', [], $css['track'] ?? '', $slide_nodes ), 'Slides' ),
			] ), 'Viewport' ),
		];

		$arrows = ! empty( $options['arrows'] ) && count( $slides ) > 1;
		$dots = ! empty( $options['dots'] ) && count( $slides ) > 1;

		if ( $arrows ) {
			$chevrons = [
				'prev' => 'left',
				'next' => 'right',
			];

			foreach ( $chevrons as $direction => $chevron ) {
				$children[] = Conversion_Context::named( $context->make_node( 'e-carousel-arrow-' . $direction, [], $css['arrow'] ?? '', [
					$context->make_node( 'e-svg', [
						'svg' => [
							'$$type' => 'icon',
							'value' => [
								'value' => [
									'$$type' => 'string',
									'value' => 'fa-solid fa-chevron-' . $chevron,
								],
								'library' => [
									'$$type' => 'string',
									'value' => 'fa-solid',
								],
							],
						],
					], $css['arrow_svg'] ?? '' ),
				] ), 'prev' === $direction ? 'Previous arrow' : 'Next arrow' );
			}
		}

		if ( $dots ) {
			$dot = $context->make_node( 'e-carousel-dot', [], $css['dot'] ?? '' );

			if ( ! empty( $css['dot_active'] ) ) {
				self::add_selected_variant( $context, $dot, $css['dot_active'] );
			}

			$children[] = Conversion_Context::named( $context->make_node( 'e-carousel-pagination', [], $css['pagination'] ?? '', [ $dot ] ), 'Pagination' );
		}

		$fade = ! empty( $options['fade'] );
		$props = [
			'transition_type' => $fade ? 'fade' : 'slide',
			'slides_per_view' => self::responsive( $options['slides_per_view'] ?? [ Legacy_Css_Collector::DESKTOP => 3 ] ),
			'slides_to_scroll' => self::responsive( $options['slides_to_scroll'] ?? [ Legacy_Css_Collector::DESKTOP => 1 ] ),
			'loop' => (bool) ( $options['loop'] ?? false ),
			'autoplay' => (bool) ( $options['autoplay'] ?? false ),
			'pause_on_hover' => (bool) ( $options['pause_on_hover'] ?? true ),
			'pause_on_interaction' => (bool) ( $options['pause_on_interaction'] ?? true ),
			'show_arrows' => $arrows,
			'pagination_type' => $dots ? 'dots' : 'none',
			'carousel_name' => (string) ( $options['name'] ?? '' ),
		];

		if ( is_numeric( $options['autoplay_delay'] ?? null ) ) {
			$props['autoplay_delay'] = (int) $options['autoplay_delay'];
		}

		if ( is_numeric( $options['speed'] ?? null ) ) {
			// The atomic carousel accepts 100–3000ms.
			$props['transition_speed'] = max( 100, min( 3000, (int) $options['speed'] ) );
		}

		return $context->make_node( self::TYPE, $props, $css['root'] ?? '', $children, $id );
	}

	private static function responsive( array $values ): array {
		$value = [];

		foreach ( $values as $breakpoint => $number ) {
			$value[ $breakpoint ] = [
				'$$type' => 'number',
				'value' => max( 1, min( 10, (int) $number ) ),
			];
		}

		return [
			'$$type' => 'responsive',
			'value' => $value,
		];
	}

	/**
	 * The CSS builder writes hover, focus and active; the current dot is the atomic `selected` state, so its
	 * variant is built as a plain desktop one and moved to that state.
	 */
	/**
	 * Adds `$declarations` as the node's `selected` state (the current dot, the open tab).
	 */
	public static function add_selected_variant( Conversion_Context $context, array &$dot, string $declarations ): void {
		$probe = $context->make_node( 'e-carousel-dot', [], $declarations );
		$probe_style = reset( $probe['styles'] );
		$variant = $probe_style ? reset( $probe_style['variants'] ) : null;

		if ( ! $variant ) {
			return;
		}

		$variant['meta']['state'] = 'e--selected';

		if ( empty( $dot['styles'] ) ) {
			$dot['styles'] = $probe['styles'];
			$style_id = key( $dot['styles'] );
			$dot['styles'][ $style_id ]['variants'] = [ $variant ];
			$dot['settings']['classes'] = $probe['settings']['classes'];

			return;
		}

		$style_id = key( $dot['styles'] );
		$dot['styles'][ $style_id ]['variants'][] = $variant;
	}
}
