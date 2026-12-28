<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Icon → an `e-div-block` (the widget, aligning with text-align as legacy does) holding the `e-svg` icon box.
 */
class Icon_Mapper extends Widget_Mapper_Base {
	const ICON = 'icon';

	private string $view = 'default';

	public function get_legacy_type(): string {
		return 'icon';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-icon-wrapper' => self::base(),
		] + Icon_Builder::routes( self::ICON, $this->view );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$this->view = (string) ( $settings['view'] ?? 'default' );
		$svg = Icon_Builder::svg_setting( $settings['selected_icon'] ?? null );

		if ( null === $svg ) {
			$context->note( 'The icon is empty or uses an old icon format' );
			return null;
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		Icon_Builder::finalize( $router, self::ICON, $this->view, (string) ( $settings['shape'] ?? 'circle' ), $context );

		// Legacy `.elementor-icon-wrapper` is a block with line-height 0, so the box has no gap under the icon.
		$router->add_default( self::ROOT, 'line-height', '0' );

		$icon = $context->make_node( 'e-svg', [
			'svg' => $svg,
			'link' => self::link( $settings['link'] ?? null ),
		], $router->css( self::ICON ) );

		return [
			$context->make_node( 'e-div-block', [], $router->css( self::ROOT ), [ $icon ], $node['id'] ?? null ),
		];
	}
}
