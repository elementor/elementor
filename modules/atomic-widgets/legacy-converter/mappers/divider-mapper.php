<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The atomic divider is a filled box (background + height), the legacy one a border, so the line's color and
 * weight move to background-color and height. Styles other than solid and the icon/text variants are left out.
 *
 * The legacy widget is a wrapper (sized like any widget) around the line (its own width and alignment). When both
 * have a width, say a 200px line in a full-width widget, they become an e-div-block around the e-divider;
 * otherwise one e-divider carries both.
 */
class Divider_Mapper extends Widget_Mapper_Base {
	public function get_legacy_type(): string {
		return 'divider';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-divider-separator' => self::base( 'line' ),
			' .elementor-divider' => self::base( 'spacing' ),
			// A divider with text or an icon becomes a plain line.
			' .elementor-divider__text' => false,
			' .elementor-divider__element' => false,
			' .elementor-icon' => false,
			' .elementor-icon i' => false,
			' .elementor-icon svg' => false,
		];
	}

	protected function get_variable_routes(): array {
		return array_merge( parent::get_variable_routes(), [
			'--divider-color' => [
				'target' => 'line',
				'property' => 'background-color',
			],
			'--divider-border-width' => [
				'target' => 'line',
				'property' => 'height',
			],
			'--divider-border-style' => false,
			'--divider-pattern-height' => false,
			'--divider-pattern-size' => false,
			'--divider-element-spacing' => false,
			'--divider-icon-size' => false,
		] );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$style = $settings['style'] ?? 'solid';

		if ( 'solid' !== $style ) {
			$context->note( sprintf( 'The "%s" divider style became a solid line', $style ) );
		}

		$look = $settings['look'] ?? 'line';

		if ( 'line_text' === $look ) {
			$context->note( sprintf( 'The divider text "%s" was left out: the atomic divider is a plain line', (string) ( $settings['text'] ?? '' ) ) );
		} elseif ( 'line_icon' === $look ) {
			$context->note( 'The divider icon was left out: the atomic divider is a plain line' );
		}

		// The legacy align control writes `margin-{{VALUE}}: 0`, which is `margin-center` for a centered line.
		$router->rewrite( 'spacing', 'margin-center', fn() => [] );
		$router->rewrite( 'line', 'margin-center', fn() => [] );

		// The gap above and below the line is padding on the legacy wrapper; margins on the atomic line.
		$router->rewrite( 'spacing', 'padding-block-start', fn( $value ) => [ 'margin-top' => $value ] );
		$router->rewrite( 'spacing', 'padding-block-end', fn( $value ) => [ 'margin-bottom' => $value ] );

		if ( $this->has_own_width( $router, 'line' ) && $this->has_own_width( $router, self::ROOT ) ) {
			// The line's margins already align it inside the wrapper.
			$router->rewrite( 'spacing', 'text-align', fn() => [] );
			$router->merge_target( 'spacing', 'line' );
			$router->add_default( self::ROOT, 'padding', '0px' );

			$line = $context->make_node( 'e-divider', [], $router->css( 'line' ) );

			return [
				$context->make_node( 'e-div-block', [], $router->css( self::ROOT ), [ $line ], $node['id'] ?? null ),
			];
		}

		$router->merge_target( 'line', self::ROOT );
		$router->merge_target( 'spacing', self::ROOT );

		self::text_align_to_margins( $router );

		return [
			$context->make_node( 'e-divider', [], $router->css( self::ROOT ), [], $node['id'] ?? null ),
		];
	}

	/**
	 * Lets an e-divider draw a line with its border, as the legacy widgets' separators do: its base style is a 1px
	 * black bar, 100% wide (which side margins would push past its container), with a transparent border.
	 */
	public static function as_border_line( Style_Router $router, string $target ): void {
		$router->set( $target, 'background-color', 'transparent' );
		$router->set( $target, 'width', 'auto' );
		// The divider's base style makes the border transparent; a legacy border is the text color by default.
		$router->add_default( $target, 'border-color', 'currentColor' );
		// Instead of the <hr>'s own margins.
		$router->add_default( $target, 'margin-block-start', '0px' );
		$router->add_default( $target, 'margin-block-end', '0px' );
	}

	private function has_own_width( Style_Router $router, string $target ): bool {
		foreach ( [ 'desktop', 'tablet', 'mobile' ] as $breakpoint ) {
			if ( $router->has( $target, 'width', $breakpoint ) ) {
				return true;
			}
		}

		return false;
	}
}
