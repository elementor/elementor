<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Button_Mapper extends Widget_Mapper_Base {
	/**
	 * `.elementor-button.elementor-size-*`: font size, padding, radius. Shared with the Pro widgets that render a
	 * legacy button (form, price table).
	 */
	const BUTTON_SIZES = [
		'xs' => [ '13px', '10px 20px', '2px' ],
		'sm' => [ '15px', '12px 24px', '3px' ],
		'md' => [ '16px', '15px 30px', '4px' ],
		'lg' => [ '18px', '20px 40px', '5px' ],
		'xl' => [ '20px', '25px 50px', '6px' ],
	];

	public function get_legacy_type(): string {
		return 'button';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-button' => self::base(),
			' a.elementor-button' => self::base(),
			' .elementor-button:hover' => self::hover(),
			' .elementor-button:focus' => self::hover(),
			' a.elementor-button:hover' => self::hover(),
			' a.elementor-button:focus' => self::hover(),
			' .elementor-button:hover svg' => false,
			' .elementor-button:focus svg' => false,
			' .elementor-button svg' => false,
			' .elementor-button-content-wrapper' => false,
			' .elementor-button .elementor-button-content-wrapper' => false,
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$this->apply_alignment( $router, $settings );

		// `fill` colors the legacy icon, which is left out.
		$router->rewrite( self::ROOT, 'fill', fn() => [] );

		if ( ! empty( $settings['selected_icon']['value'] ) ) {
			$context->note( 'The button icon was left out' );
		}

		return [
			$context->make_node(
				'e-button',
				[
					'text' => (string) ( $settings['text'] ?? '' ),
					'link' => self::link( $settings['link'] ?? null ),
				],
				$router->css( self::ROOT ),
				[],
				$node['id'] ?? null
			),
		];
	}

	/**
	 * The legacy button aligns with a CSS class (`elementor-align-center`), not a style control, so it is not in
	 * the collected CSS; it's read from the settings instead.
	 */
	private function apply_alignment( Style_Router $router, array $settings ): void {
		$by_breakpoint = [
			Legacy_Css_Collector::DESKTOP => $settings['align'] ?? '',
			'tablet' => $settings['align_tablet'] ?? '',
			'mobile' => $settings['align_mobile'] ?? '',
		];

		// The legacy button sits at its own width at the start; an atomic flex child would stretch.
		if ( '' === $by_breakpoint[ Legacy_Css_Collector::DESKTOP ] ) {
			$by_breakpoint[ Legacy_Css_Collector::DESKTOP ] = 'left';
		}

		foreach ( $by_breakpoint as $breakpoint => $align ) {
			switch ( $align ) {
				case 'center':
					$router->add_default( self::ROOT, 'align-self', 'center', $breakpoint );
					break;
				case 'right':
				case 'end':
					$router->add_default( self::ROOT, 'align-self', 'flex-end', $breakpoint );
					break;
				case 'justify':
				case 'stretch':
					$router->add_default( self::ROOT, 'align-self', 'stretch', $breakpoint );
					break;
				case 'left':
				case 'start':
					$router->add_default( self::ROOT, 'align-self', 'flex-start', $breakpoint );
					break;
			}
		}
	}
}
