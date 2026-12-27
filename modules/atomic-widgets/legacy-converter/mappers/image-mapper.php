<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Image_Mapper extends Widget_Mapper_Base {
	public function get_legacy_type(): string {
		return 'image';
	}

	const IMG = 'img';

	protected function get_selector_routes(): array {
		return [
			' img' => self::base( self::IMG ),
			':hover img' => self::hover( self::IMG ),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$image = $settings['image'] ?? [];

		if ( empty( $image['url'] ) && empty( $image['id'] ) ) {
			$context->note( 'The image has no source' );
			return null;
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		// The hover animation's duration is written on the <img>; on the atomic image it is the transition.
		$router->rewrite( self::IMG, 'transition-duration', fn( $value ) => [ 'transition' => 'all ' . trim( $value ) ] );

		// The legacy image widget is centered unless its alignment is set.
		if ( ! $router->has( self::ROOT, 'text-align' ) ) {
			$router->add_default( self::ROOT, 'text-align', 'center' );
		}

		// A % width on the legacy <img> is relative to the widget wrapper, a flex item that shrinks to fit. The atomic
		// image is one box, so the same % would be of the whole row: keep the wrapper as an e-div-block.
		$keep_wrapper = self::has_percent_width( $router, self::IMG );

		if ( $keep_wrapper ) {
			// The wrapper's alignment places the <img>: move it to the image, per breakpoint.
			foreach ( [ 'desktop', 'tablet', 'mobile' ] as $breakpoint ) {
				$align = $router->get( self::ROOT, 'text-align', $breakpoint );

				if ( $align ) {
					$router->add_default( self::IMG, 'text-align', $align, $breakpoint );
				}
			}

			$router->rewrite( self::ROOT, 'text-align', fn() => [] );
			self::text_align_to_margins( $router, self::IMG );
			$router->add_default( self::ROOT, 'padding', '0px' );
		} else {
			$router->merge_target( self::IMG, self::ROOT );
			self::text_align_to_margins( $router );

			// The image is the root here: `width: auto` would override its `width` attribute and stretch it.
			$router->rewrite( self::ROOT, 'width', fn( $value ) => 'auto' === $value ? [] : [ 'width' => $value ] );
		}

		if ( ! empty( $settings['caption_source'] ) && 'none' !== $settings['caption_source'] ) {
			$context->note( 'The image caption was left out' );
		}

		// The atomic source is an attachment or a URL, never both. The library import has already copied the image
		// into the media library, so prefer the attachment.
		$src = ! empty( $image['id'] )
			? [ 'id' => (int) $image['id'] ]
			: [ 'url' => (string) $image['url'] ];

		$image_settings = [
			'image' => [
				'src' => $src,
				'size' => $settings['image_size'] ?? 'large', // The legacy control's default.
			],
			'link' => $this->get_link( $settings, $image ),
		];

		if ( $keep_wrapper ) {
			$inner = $context->make_node( 'e-image', $image_settings, $router->css( self::IMG ) );

			return [
				$context->make_node( 'e-div-block', [], $router->css( self::ROOT ), [ $inner ], $node['id'] ?? null ),
			];
		}

		return [
			$context->make_node( 'e-image', $image_settings, $router->css( self::ROOT ), [], $node['id'] ?? null ),
		];
	}

	private function get_link( array $settings, array $image ): ?array {
		switch ( $settings['link_to'] ?? 'none' ) {
			case 'file':
				return self::link( [ 'url' => $image['url'] ?? '' ] );
			case 'custom':
				return self::link( $settings['link'] ?? null );
			default:
				return null;
		}
	}
}
