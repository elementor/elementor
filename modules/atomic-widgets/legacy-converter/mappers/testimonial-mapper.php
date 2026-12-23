<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Testimonial → an `e-flexbox` with the quote (`e-paragraph`) and the meta: the image (`e-image`) and the name and
 * job (`e-paragraph`s), side by side (aside) or stacked (top). Defaults from `widget-testimonial.scss`.
 */
class Testimonial_Mapper extends Widget_Mapper_Base {
	const WRAP = 'wrap';
	const CONTENT = 'content';
	const META = 'meta';
	const IMAGE = 'image';
	const DETAILS = 'details';
	const NAME = 'name';
	const JOB = 'job';

	public function get_legacy_type(): string {
		return 'testimonial';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-testimonial-wrapper' => self::base( self::WRAP ),
			' .elementor-testimonial-content' => self::base( self::CONTENT ),
			' .elementor-testimonial-wrapper .elementor-testimonial-content' => self::base( self::CONTENT ),
			' .elementor-testimonial-meta' => self::base( self::META ),
			' .elementor-testimonial-wrapper .elementor-testimonial-image img' => self::base( self::IMAGE ),
			' .elementor-testimonial-image img' => self::base( self::IMAGE ),
			' .elementor-testimonial-name' => self::base( self::NAME ),
			' .elementor-testimonial-job' => self::base( self::JOB ),
			' .elementor-testimonial-details' => self::base( self::DETAILS ),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$router->merge_target( self::WRAP, self::ROOT );
		$is_aside = 'top' !== ( $settings['testimonial_image_position'] ?? 'aside' );
		$link = self::link( $settings['link'] ?? null );

		$this->add_legacy_defaults( $router, $is_aside );

		$nodes = [];
		$content = (string) ( $settings['testimonial_content'] ?? '' );

		if ( '' !== trim( $content ) ) {
			$nodes[] = $context->make_node( 'e-paragraph', [
				'paragraph' => $content,
				'tag' => 'p',
			], $router->css( self::CONTENT ) );
		}

		$meta = [];
		$image = $settings['testimonial_image'] ?? [];

		if ( ! empty( $image['id'] ) || ! empty( $image['url'] ) ) {
			$meta[] = $context->make_node( 'e-image', [
				'image' => [
					'src' => ! empty( $image['id'] ) ? [ 'id' => (int) $image['id'] ] : [ 'url' => (string) $image['url'] ],
					'size' => $settings['testimonial_image_size'] ?? 'full',
				],
				'link' => $link,
			], $router->css( self::IMAGE ) );
		}

		$details = [];

		foreach ( [
			self::NAME => 'testimonial_name',
			self::JOB => 'testimonial_job',
		] as $target => $key ) {
			$text = (string) ( $settings[ $key ] ?? '' );

			if ( '' !== trim( $text ) ) {
				$details[] = $context->make_node( 'e-paragraph', [
					'paragraph' => $text,
					'tag' => 'p',
					'link' => $link,
				], $router->css( $target ) );
			}
		}

		if ( ! empty( $details ) ) {
			$meta[] = $context->make_node( 'e-div-block', [], $router->css( self::DETAILS ), $details );
		}

		if ( ! empty( $meta ) ) {
			$nodes[] = $context->make_node( 'e-flexbox', [], $router->css( self::META ), $meta );
		}

		// Nothing to show: no empty layout box.
		if ( empty( $nodes ) ) {
			return null;
		}

		return [
			$context->make_node( 'e-flexbox', [], $router->css( self::ROOT ), $nodes, $node['id'] ?? null ),
		];
	}

	private function add_legacy_defaults( Style_Router $router, bool $is_aside ): void {
		$router->set( self::META, 'display', 'flex' );
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', 'column' );
		$router->add_default( self::ROOT, 'text-align', 'center' );

		// The meta block sits by text-align in legacy (an inline-block); in a column that is align-items.
		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$align = $router->get( self::ROOT, 'text-align', $breakpoint );

			if ( null !== $align ) {
				$flex = Media_Box_Mapper_Base::text_align_to_flex( $align );
				$router->set( self::ROOT, 'align-items', $flex, $breakpoint );

				// Stacked, the image and the details each follow the text alignment too.
				if ( ! $is_aside ) {
					$router->set( self::META, 'align-items', $flex, $breakpoint );
				}
			}
		}

		$router->add_default( self::CONTENT, 'font-size', '1.3em' );
		$router->add_default( self::CONTENT, 'margin-bottom', '20px' );
		$router->add_default( self::CONTENT, 'align-self', 'stretch' );

		$router->set( self::META, 'flex-direction', $is_aside ? 'row' : 'column' );
		$router->set( self::META, 'gap', $is_aside ? '15px' : '20px' );

		if ( $is_aside ) {
			$router->set( self::META, 'align-items', 'center' );
		}

		$router->add_default( self::IMAGE, 'width', '60px' );
		$router->add_default( self::IMAGE, 'height', '60px' );
		$router->add_default( self::IMAGE, 'border-radius', '50%' );
		$router->add_default( self::IMAGE, 'object-fit', 'cover' );
		$router->add_default( self::IMAGE, 'flex-shrink', '0' );

		if ( $is_aside ) {
			$router->add_default( self::DETAILS, 'text-align', 'start' );
		}

		$router->add_default( self::NAME, 'line-height', '1.5' );
		$router->add_default( self::JOB, 'font-size', '0.85em' );
	}
}
