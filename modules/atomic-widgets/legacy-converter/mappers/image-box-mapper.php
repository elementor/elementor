<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The image spacing is a margin on the side facing the text, written for every position
 * (`.elementor-position-left .elementor-image-box-img`); only the widget's own position applies. Below tablet the
 * legacy stylesheet stacks the image on top with a 15px gap, whatever the position.
 */
class Image_Box_Mapper extends Media_Box_Mapper_Base {
	const MOBILE_SPACING = '15px';

	const SPACING_SIDE = [
		'left' => 'margin-right',
		'right' => 'margin-left',
		'top' => 'margin-bottom',
	];

	public function get_legacy_type(): string {
		return 'image-box';
	}

	protected function get_selector_routes(): array {
		$routes = [
			' .elementor-image-box-wrapper' => self::base( self::WRAP ),
			' .elementor-image-box-img' => self::base( self::MEDIA ),
			' .elementor-image-box-wrapper .elementor-image-box-img' => self::base( self::MEDIA ),
			' .elementor-image-box-img img' => self::base( 'img' ),
			':hover .elementor-image-box-img img' => self::hover( 'img' ),
			' .elementor-image-box-content' => self::base( self::CONTENT ),
			' .elementor-image-box-title' => self::base( self::TITLE ),
			' .elementor-image-box-title a' => self::base( self::TITLE ),
			' .elementor-image-box-description' => self::base( self::DESCRIPTION ),
		];

		foreach ( array_keys( self::SPACING_SIDE ) as $position ) {
			$routes[ '.elementor-position-' . $position . ' .elementor-image-box-img' ] = self::base( 'spacing-' . $position );
		}

		return $routes;
	}

	protected function get_positions( array $settings ): array {
		$desktop = self::position( $settings['position'] ?? 'top' );
		$tablet = empty( $settings['position_tablet'] ) ? $desktop : self::position( $settings['position_tablet'] );

		return [
			Legacy_Css_Collector::DESKTOP => $desktop,
			'tablet' => $tablet,
			'mobile' => 'top',
		];
	}

	protected function row_align_items( array $settings, string $breakpoint, Style_Router $router ): string {
		$value = 'tablet' === $breakpoint && ! empty( $settings['content_vertical_alignment_tablet'] )
			? $settings['content_vertical_alignment_tablet']
			: ( $settings['content_vertical_alignment'] ?? 'top' );

		return (string) $value;
	}

	protected function make_media( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$image = $settings['image'] ?? [];

		if ( empty( $image['id'] ) && empty( $image['url'] ) ) {
			$router->remove_target( self::MEDIA );
			$router->remove_target( 'img' );
			return null;
		}

		$this->apply_spacing( $settings, $router );

		// The holder's width sizes the image (`img` fills it); the image's own styles go on the same node.
		$router->merge_target( 'img', self::MEDIA );
		$router->rewrite( self::MEDIA, 'transition-duration', fn( $value ) => [ 'transition' => 'all ' . trim( $value ) ] );
		$router->add_default( self::MEDIA, 'flex-shrink', '1' );

		$src = ! empty( $image['id'] )
			? [ 'id' => (int) $image['id'] ]
			: [ 'url' => (string) $image['url'] ];

		return $context->make_node( 'e-image', [
			'image' => [
				'src' => $src,
				'size' => $settings['thumbnail_size'] ?? 'full',
			],
			'link' => self::link( $settings['link'] ?? null ),
		], $router->css( self::MEDIA ) );
	}

	private function apply_spacing( array $settings, Style_Router $router ): void {
		$positions = $this->get_positions( $settings );

		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$position = $positions[ $breakpoint ];
			$legacy_position = 'start' === $position ? 'left' : ( 'end' === $position ? 'right' : 'top' );
			$own_side = self::SPACING_SIDE[ $legacy_position ];

			// Every side starts at 0, so a side used at a wider breakpoint doesn't leak down.
			foreach ( self::SPACING_SIDE as $side ) {
				if ( $side !== $own_side && Legacy_Css_Collector::DESKTOP !== $breakpoint ) {
					$router->set( self::MEDIA, $side, '0px', $breakpoint );
				}
			}

			$spacing = $router->cascaded( 'spacing-' . $legacy_position, $own_side, $breakpoint );

			if ( 'mobile' === $breakpoint ) {
				$is_top = 'top' === self::position_to_legacy( $settings['position'] ?? 'top' );
				$spacing = $router->get( self::MEDIA, 'margin-bottom', 'mobile' ) ?? ( $is_top ? $spacing : null ) ?? self::MOBILE_SPACING;
				// The legacy `margin-inline: auto !important` cancels the side spacing on mobile.
				$router->set( self::MEDIA, 'margin-left', '0px', 'mobile' );
				$router->set( self::MEDIA, 'margin-right', '0px', 'mobile' );
			}

			if ( null !== $spacing ) {
				$router->set( self::MEDIA, $own_side, $spacing, $breakpoint );
			}
		}

		foreach ( array_keys( self::SPACING_SIDE ) as $position ) {
			$router->remove_target( 'spacing-' . $position );
		}
	}

	private static function position( string $value ): string {
		return [
			'left' => 'start',
			'right' => 'end',
		][ $value ] ?? 'top';
	}

	private static function position_to_legacy( string $value ): string {
		return in_array( $value, [ 'left', 'right' ], true ) ? $value : 'top';
	}
}
