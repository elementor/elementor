<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Widget_Mapper_Base implements Element_Mapper {
	const ROOT = 'root';

	/**
	 * Widget-specific selectors (relative to the wrapper) and where they land, on top of the common wrapper routes.
	 *
	 * @return array<string, array{target: string, state: ?string}>
	 */
	abstract protected function get_selector_routes(): array;

	protected function get_variable_routes(): array {
		return Style_Router::common_item_variables( self::ROOT );
	}

	/**
	 * Reads the widget's legacy CSS and sorts it; anything without a route becomes a note in the report.
	 */
	/**
	 * Legacy widgets whose stylesheets size them by `--container-widget-width` (100% in a column).
	 */
	const CONTAINER_WIDTH_WIDGETS = [ 'divider', 'google_maps', 'accordion', 'toggle', 'video', 'image-carousel', 'media-carousel', 'testimonial-carousel', 'slides', 'tabs' ];

	protected function route_styles( array $node, Conversion_Context $context ): ?Style_Router {
		$instance = $context->create_legacy_instance( $node );

		if ( ! $instance ) {
			$context->note( 'The legacy widget is not registered, so its styles could not be read' );
			return null;
		}

		$router = new Style_Router(
			array_merge( Style_Router::common_widget_routes( self::ROOT ), $this->get_selector_routes() ),
			$this->get_variable_routes()
		);

		$router->route( Legacy_Css_Collector::collect( $instance ) );
		$router->compose_transforms( self::ROOT );
		$router->complete_background_layers( self::ROOT );

		// Atomic containers carry the legacy `e-con` class and so `width: var(--width)` (100%); a legacy widget is
		// as wide as its content unless it reads `--container-widget-width`.
		if ( ! in_array( $this->get_legacy_type(), self::CONTAINER_WIDTH_WIDGETS, true ) ) {
			$router->add_default( self::ROOT, 'width', 'auto' );
		}

		foreach ( $router->get_dropped() as $dropped ) {
			$context->note( 'Style not converted: ' . $dropped );
		}

		// Legacy positions a widget with a class (`elementor-absolute`, `elementor-fixed`), which the collector cannot
		// see; the offsets themselves are inline CSS and arrive on their own.
		$position = (string) ( $node['settings']['_position'] ?? '' );

		if ( in_array( $position, [ 'absolute', 'fixed' ], true ) ) {
			$router->set( self::ROOT, 'position', $position );
		}

		// Image, icon, button, social icons and more: a CSS keyframe class no atomic element plays.
		$hover_animation = (string) ( $node['settings']['hover_animation'] ?? '' );

		if ( '' !== $hover_animation ) {
			$context->note( sprintf( 'The "%s" hover animation has no atomic equivalent', $hover_animation ) );
		}

		return $router;
	}

	protected static function base( string $target = self::ROOT ): array {
		return [
			'target' => $target,
			'state' => null,
		];
	}

	protected static function hover( string $target = self::ROOT ): array {
		return [
			'target' => $target,
			'state' => Style_Router::STATE_HOVER,
		];
	}

	/** The open accordion item's header, the current menu item: a class state the frontend toggles. */
	protected static function selected( string $target = self::ROOT ): array {
		return [
			'target' => $target,
			'state' => Style_Router::STATE_SELECTED,
		];
	}

	/**
	 * A legacy URL control value (`url`, `is_external`) as an atomic link.
	 */
	public static function link( $legacy_link ): ?array {
		$url = is_array( $legacy_link ) ? trim( (string) ( $legacy_link['url'] ?? '' ) ) : '';

		if ( '' === $url ) {
			return null;
		}

		return [
			'$$type' => 'link',
			'value' => [
				'destination' => [
					'$$type' => 'url',
					'value' => $url,
				],
				'isTargetBlank' => [
					'$$type' => 'boolean',
					'value' => ! empty( $legacy_link['is_external'] ),
				],
			],
		];
	}

	/**
	 * Legacy horizontal alignment written as `text-align` on the wrapper; for an element that is its own box
	 * (image, button) that becomes auto margins. Both sides are always written, so a narrower breakpoint's
	 * alignment replaces the wider one's instead of inheriting its auto margin.
	 */
	protected static function text_align_to_margins( Style_Router $router, string $target = self::ROOT ): void {
		$router->rewrite( $target, 'text-align', function ( string $value ) {
			switch ( trim( $value ) ) {
				case 'center':
					return [
						'margin-left' => 'auto',
						'margin-right' => 'auto',
					];
				case 'right':
				case 'end':
					return [
						'margin-left' => 'auto',
						'margin-right' => '0px',
					];
				default:
					return [
						'margin-left' => '0px',
						'margin-right' => 'auto',
					];
			}
		} );
	}

	/**
	 * Whether a target has a width in % on any breakpoint: a legacy inner element sized against its widget wrapper.
	 */
	protected static function has_percent_width( Style_Router $router, string $target ): bool {
		foreach ( [ 'desktop', 'tablet', 'mobile' ] as $breakpoint ) {
			$width = $router->get( $target, 'width', $breakpoint );

			if ( $width && '%' === substr( trim( $width ), -1 ) ) {
				return true;
			}
		}

		return false;
	}
}
