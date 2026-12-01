<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Styles_Resolver;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Styles_Resolver extends TestCase {
	const WIDGET_ID = 'test/badge';
	const DEFAULT_ROOT_COLOR = '#000001';
	const LIGHT_TITLE_COLOR = '#000002';
	const DARK_ROOT_COLOR = '#000003';
	const REGULAR_SIZE_ROOT_COLOR = '#000004';

	public function test_resolve__gives_the_default_then_the_active_option_in_cascade_order() {
		// Arrange.
		$marker = $this->marker_with_presets( [ 'tone' => 'dark' ] );

		// Act.
		$layers = Widget_Styles_Resolver::resolve( $this->definition(), $marker );

		// Assert.
		$this->assertSame( [
			$this->default_layer( self::DEFAULT_ROOT_COLOR ),
			$this->preset_layer( 'tone', 'dark', self::DARK_ROOT_COLOR ),
			$this->preset_layer( 'size', 'regular', self::REGULAR_SIZE_ROOT_COLOR ),
		], $layers['root'] );
	}

	public function test_resolve__falls_back_to_the_preset_default_for_a_missing_or_unknown_option() {
		// Arrange.
		$definition = $this->definition();

		// Act.
		$without_values = Widget_Styles_Resolver::resolve( $definition, [ 'id' => self::WIDGET_ID, 'version' => 1 ] );
		$with_unknown_option = Widget_Styles_Resolver::resolve( $definition, $this->marker_with_presets( [ 'tone' => 'removed' ] ) );

		// Assert.
		$this->assertSame( [ $this->preset_layer( 'tone', 'light', self::LIGHT_TITLE_COLOR ) ], $without_values['title'] );
		$this->assertSame( $without_values, $with_unknown_option );
	}

	public function test_resolve__leaves_out_parts_the_active_options_and_defaults_dont_style() {
		// Arrange.
		$marker = $this->marker_with_presets( [ 'tone' => 'dark' ] );

		// Act.
		$layers = Widget_Styles_Resolver::resolve( $this->definition(), $marker );

		// Assert.
		$this->assertSame( [ 'root' ], array_keys( $layers ) );
	}

	public function test_resolve__returns_nothing_for_a_definition_without_styles() {
		// Arrange.
		$definition = [
			'id' => self::WIDGET_ID,
			'template' => [ 'elType' => 'e-flexbox', 'part' => 'root' ],
		];

		// Act.
		$layers = Widget_Styles_Resolver::resolve( $definition, [] );

		// Assert.
		$this->assertSame( [], $layers );
	}

	private function definition(): array {
		return [
			'id' => self::WIDGET_ID,
			'style' => [
				'defaults' => [
					'root' => $this->color_style( self::DEFAULT_ROOT_COLOR ),
				],
				'appearance' => [
					[
						'id' => 'tone',
						'label' => 'Tone',
						'default' => 'light',
						'options' => [
							[
								'id' => 'light',
								'label' => 'Light',
								'styles' => [ 'title' => $this->color_style( self::LIGHT_TITLE_COLOR ) ],
							],
							[
								'id' => 'dark',
								'label' => 'Dark',
								'styles' => [ 'root' => $this->color_style( self::DARK_ROOT_COLOR ) ],
							],
						],
					],
					[
						'id' => 'size',
						'label' => 'Size',
						'default' => 'regular',
						'options' => [
							[
								'id' => 'regular',
								'label' => 'Regular',
								'styles' => [ 'root' => $this->color_style( self::REGULAR_SIZE_ROOT_COLOR ) ],
							],
						],
					],
				],
			],
		];
	}

	private function marker_with_presets( array $presets ): array {
		return [
			'id' => self::WIDGET_ID,
			'version' => 1,
			'values' => [ 'presets' => $presets ],
		];
	}

	private function default_layer( string $color ): array {
		return [
			'source' => 'default',
			'variants' => $this->color_style( $color )['variants'],
		];
	}

	private function preset_layer( string $preset, string $option, string $color ): array {
		return [
			'source' => 'preset',
			'preset' => $preset,
			'option' => $option,
			'variants' => $this->color_style( $color )['variants'],
		];
	}

	private function color_style( string $color ): array {
		return [
			'variants' => [
				[
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'props' => [
						'color' => [
							'$$type' => 'color',
							'value' => $color,
						],
					],
				],
			],
		];
	}
}
