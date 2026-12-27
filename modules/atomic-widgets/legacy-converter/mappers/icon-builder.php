<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A legacy `.elementor-icon` (Icon, Icon Box, Social Icons…) as an atomic `e-svg`.
 *
 * Legacy draws the icon as a 1em glyph inside a box (`_icon.scss`): the size is the box's `font-size`, the Stacked
 * and Framed views add `.5em` padding, a gray background or a 3px border, and the shape rounds the box. `e-svg`
 * is that box (border-box, the SVG fills it), so its width is the glyph plus padding and border.
 */
class Icon_Builder {
	const DEFAULT_SIZE = '50px';
	const DEFAULT_PRIMARY = '#69727d';
	const DEFAULT_SECONDARY = '#ffffff';
	const VIEWS = [ 'default', 'stacked', 'framed' ];

	/**
	 * The legacy icon control value (`value`, `library`) as the `e-svg` `svg` setting.
	 */
	public static function svg_setting( $legacy_icon ): ?array {
		if ( ! is_array( $legacy_icon ) || empty( $legacy_icon['value'] ) ) {
			return null;
		}

		$library = (string) ( $legacy_icon['library'] ?? '' );

		if ( 'svg' === $library ) {
			$url = (string) ( $legacy_icon['value']['url'] ?? '' );
			$id = $legacy_icon['value']['id'] ?? null;

			if ( '' === $url && empty( $id ) ) {
				return null;
			}

			$value = [];

			if ( ! empty( $id ) ) {
				$value['id'] = [
					'$$type' => 'image-attachment-id',
					'value' => (int) $id,
				];
			}

			if ( '' !== $url ) {
				$value['url'] = [
					'$$type' => 'url',
					'value' => $url,
				];
			}

			return [
				'$$type' => 'svg-src',
				'value' => $value,
			];
		}

		if ( ! is_string( $legacy_icon['value'] ) || '' === $library ) {
			return null;
		}

		return [
			'$$type' => 'icon',
			'value' => [
				'value' => [
					'$$type' => 'string',
					'value' => $legacy_icon['value'],
				],
				'library' => [
					'$$type' => 'string',
					'value' => $library,
				],
			],
		];
	}

	/**
	 * The e-svg's size for a glyph legacy drew in a 1em square. The atomic accordion sizes its icons by height and
	 * lets the width follow the SVG's own ratio, so a wide uploaded SVG (a 43×6 minus) gets the height that makes
	 * it 1em wide; anything else is the 1em square.
	 *
	 * @param array|null $svg The `svg` setting from `svg_setting()`.
	 */
	public static function glyph_css( ?array $svg ): string {
		$ratio = self::aspect_ratio( $svg );
		$height = $ratio && $ratio > 1 ? rtrim( rtrim( number_format( 1 / $ratio, 3, '.', '' ), '0' ), '.' ) . 'em' : '1em';

		// A flex box: an inline SVG would sit on the text baseline of the inline-block e-svg, below the box's center.
		return sprintf( 'display: flex; align-items: center; justify-content: center; width: 1em; height: %s;', $height );
	}

	/**
	 * Width over height of an uploaded SVG, from its viewBox or its width and height attributes; null for an icon
	 * font glyph or a file that can't be read.
	 */
	private static function aspect_ratio( ?array $svg ): ?float {
		if ( 'svg-src' !== ( $svg['$$type'] ?? '' ) ) {
			return null;
		}

		$id = (int) ( $svg['value']['id']['value'] ?? 0 );
		$url = (string) ( $svg['value']['url']['value'] ?? '' );

		if ( ! $id && '' !== $url ) {
			$id = (int) attachment_url_to_postid( $url );
		}

		$path = $id ? get_attached_file( $id ) : null;

		if ( ! $path || ! file_exists( $path ) ) {
			return null;
		}

		$content = (string) Utils::file_get_contents( $path );

		if ( ! preg_match( '/<svg\b[^>]*>/i', $content, $tag ) ) {
			return null;
		}

		if ( preg_match( '/\bviewBox\s*=\s*["\']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i', $tag[0], $box ) ) {
			[ $width, $height ] = [ (float) $box[1], (float) $box[2] ];
		} elseif ( preg_match( '/\bwidth\s*=\s*["\']([\d.]+)(?:px)?["\']/i', $tag[0], $w ) && preg_match( '/\bheight\s*=\s*["\']([\d.]+)(?:px)?["\']/i', $tag[0], $h ) ) {
			[ $width, $height ] = [ (float) $w[1], (float) $h[1] ];
		} else {
			return null;
		}

		return $width > 0 && $height > 0 ? $width / $height : null;
	}

	/**
	 * Selector routes for the icon box, for the view the widget uses; the other views' rules are skipped.
	 *
	 * @param string $target The router target the icon styles go to.
	 * @param string $view   default, stacked or framed.
	 * @param string $box    The selector of the icon box, relative to the wrapper (` .elementor-icon`).
	 */
	public static function routes( string $target, string $view, string $box = ' .elementor-icon' ): array {
		$base = [
			'target' => $target,
			'state' => null,
		];
		$hover = [
			'target' => $target,
			'state' => Style_Router::STATE_HOVER,
		];

		$routes = [
			$box => $base,
			$box . ' i' => $base,
			$box . ' svg' => $base,
			$box . ':hover' => $hover,
			$box . ':hover i' => $hover,
			$box . ':hover svg' => $hover,
		];

		foreach ( self::VIEWS as $each ) {
			$route = $each === $view ? $base : false;
			$hover_route = $each === $view ? $hover : false;

			$routes[ '.elementor-view-' . $each . $box ] = $route;
			$routes[ '.elementor-view-' . $each . $box . ' i' ] = $route;
			$routes[ '.elementor-view-' . $each . $box . ' svg' ] = $route;
			$routes[ '.elementor-view-' . $each . $box . ':hover' ] = $hover_route;
			$routes[ '.elementor-view-' . $each . $box . ':hover i' ] = $hover_route;
			$routes[ '.elementor-view-' . $each . $box . ':hover svg' ] = $hover_route;
			$routes[ '.elementor-view-' . $each . ' ' . ltrim( $box ) . ':hover' ] = $hover_route;
			$routes[ '.elementor-view-' . $each . ':hover' . $box ] = false;
			$routes[ '.elementor-view-' . $each . ':has(:hover)' . $box ] = false;
			$routes[ '.elementor-view-' . $each . ':has(:focus)' . $box ] = false;
		}

		return $routes;
	}

	/**
	 * Writes the legacy stylesheet defaults for the view and shape, and turns the glyph size into the box size.
	 */
	public static function finalize( Style_Router $router, string $target, string $view, string $shape, Conversion_Context $context ): void {
		$is_boxed = in_array( $view, [ 'stacked', 'framed' ], true );

		// `fill` and the glyph's own transform target the inner `<i>`/`<svg>`; on e-svg `color` drives the fill.
		$router->rewrite( $target, 'fill', fn( $value ) => [ 'color' => $value ] );
		$router->rewrite( $target, 'transition-duration', fn( $value ) => [ 'transition' => 'all ' . trim( $value ) ] );

		$router->add_default( $target, 'color', 'stacked' === $view ? self::DEFAULT_SECONDARY : self::DEFAULT_PRIMARY );

		if ( 'stacked' === $view ) {
			$router->add_default( $target, 'background-color', self::DEFAULT_PRIMARY );
		}

		if ( 'framed' === $view ) {
			$router->add_default( $target, 'border-style', 'solid' );
			$router->add_default( $target, 'border-width', '3px' );
			$router->add_default( $target, 'border-color', $router->get( $target, 'color' ) ?? self::DEFAULT_PRIMARY );
		} elseif ( 'default' === $view ) {
			$router->rewrite( $target, 'border-color', fn() => [] );
		}

		if ( $is_boxed ) {
			$router->add_default( $target, 'padding', '.5em' );

			if ( ! $router->has( $target, 'border-radius' ) ) {
				$radius = [
					'circle' => '50%',
					'rounded' => '10%',
				][ $shape ] ?? null;

				if ( $radius ) {
					$router->set( $target, 'border-radius', $radius );
				}
			}
		} else {
			$router->rewrite( $target, 'padding', fn() => [] );
		}

		$router->add_default( $target, 'font-size', self::DEFAULT_SIZE );
		self::size_box( $router, $target, $is_boxed, $context );
	}

	/**
	 * `font-size: S; padding: P; border-width: B` → `width = height = S + 2P + 2B`, per breakpoint.
	 */
	private static function size_box( Style_Router $router, string $target, bool $is_boxed, Conversion_Context $context ): void {
		$noted = false;

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$changed = $router->get( $target, 'font-size', $breakpoint )
				|| $router->get( $target, 'padding', $breakpoint )
				|| $router->get( $target, 'border-width', $breakpoint );

			if ( ! $changed ) {
				continue;
			}

			$size_value = $router->cascaded( $target, 'font-size', $breakpoint ) ?? self::DEFAULT_SIZE;
			$size = self::to_px( $size_value, null );

			if ( null === $size ) {
				$router->set( $target, 'width', $size_value, $breakpoint );
				$router->set( $target, 'height', $size_value, $breakpoint );

				if ( ! $noted ) {
					$context->note( 'The icon size is not in px, so the icon box may be a little smaller than before' );
					$noted = true;
				}
				continue;
			}

			$padding = $is_boxed ? self::first_px( $router->cascaded( $target, 'padding', $breakpoint ), $size ) : 0.0;
			$border = $is_boxed ? self::first_px( $router->cascaded( $target, 'border-width', $breakpoint ), $size ) : 0.0;
			$box = round( $size + 2 * $padding + 2 * $border, 2 ) . 'px';

			$router->set( $target, 'width', $box, $breakpoint );
			$router->set( $target, 'height', $box, $breakpoint );

			// An `em` padding was relative to the legacy font-size, which the e-svg does not have.
			if ( $is_boxed ) {
				$router->set( $target, 'padding', round( $padding, 2 ) . 'px', $breakpoint );
			}
		}

		$router->rewrite( $target, 'font-size', fn() => [] );
	}

	private static function first_px( ?string $value, float $em ): float {
		if ( null === $value ) {
			return 0.0;
		}

		$first = preg_split( '/\s+/', trim( $value ) )[0] ?? '';

		return self::to_px( $first, $em ) ?? 0.0;
	}

	private static function to_px( string $value, ?float $em ): ?float {
		$value = trim( $value );

		if ( preg_match( '/^(-?[\d.]+)px$/', $value, $m ) ) {
			return (float) $m[1];
		}

		if ( null !== $em && preg_match( '/^(-?[\d.]+)em$/', $value, $m ) ) {
			return (float) $m[1] * $em;
		}

		if ( preg_match( '/^0$/', $value ) ) {
			return 0.0;
		}

		return null;
	}
}
