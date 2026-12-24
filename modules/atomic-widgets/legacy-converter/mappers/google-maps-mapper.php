<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Google_Maps_Mapper extends Widget_Mapper_Base {
	public function get_legacy_type(): string {
		return 'google_maps';
	}

	protected function get_selector_routes(): array {
		return [
			' iframe' => self::base(),
			':hover iframe' => self::hover(),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		// The legacy iframe is as wide as the widget (`iframe { width: 100% }`); the atomic one is only as wide as the browser's default iframe.
		$router->add_default( self::ROOT, 'width', '100%' );

		$zoom = $settings['zoom']['size'] ?? null;

		return [
			$context->make_node(
				'e-google-maps',
				[
					'location' => (string) ( $settings['address'] ?? '' ),
					'zoom' => is_numeric( $zoom ) ? (int) $zoom : null,
				],
				$router->css( self::ROOT ),
				[],
				$node['id'] ?? null
			),
		];
	}
}
