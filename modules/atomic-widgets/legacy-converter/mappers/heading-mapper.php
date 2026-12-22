<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Heading_Mapper extends Widget_Mapper_Base {
	const TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span' ];
	const PARAGRAPH_TAGS = [ 'p', 'div' ];

	public function get_legacy_type(): string {
		return 'heading';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-heading-title' => self::base(),
			' .elementor-heading-title a' => self::base(),
			' .elementor-heading-title a:hover' => self::hover(),
			' .elementor-heading-title a:focus' => self::hover(),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$tag = $settings['header_size'] ?? 'h2';
		$title = (string) ( $settings['title'] ?? '' );
		$link = self::link( $settings['link'] ?? null );

		// A legacy heading set to p / div is body text; e-heading only takes heading tags and span.
		if ( in_array( $tag, self::PARAGRAPH_TAGS, true ) ) {
			return [
				$context->make_node(
					'e-paragraph',
					[
						'paragraph' => $title,
						'tag' => 'p',
						'link' => $link,
					],
					$router->css( self::ROOT ),
					[],
					$node['id'] ?? null
				),
			];
		}

		return [
			$context->make_node(
				'e-heading',
				[
					'title' => $title,
					'tag' => in_array( $tag, self::TAGS, true ) ? $tag : 'h2',
					'link' => $link,
				],
				$router->css( self::ROOT ),
				[],
				$node['id'] ?? null
			),
		];
	}
}
