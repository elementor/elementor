<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset_Option;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Quick_Edit;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Style_Section;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Style_Builders extends TestCase {
	const COLOR = [
		'$$type' => 'color',
		'value' => '#111111',
	];

	public function test_build__writes_a_section_with_its_presets_and_quick_edits_in_order() {
		// Arrange.
		$section = Style_Section::make( 'Button' )
			->quick_edit( Quick_Edit::make( 'gap' )->label( 'Gap' )->targets( [ 'root', 'icon_box' ] ) )
			->preset(
				Preset::make( 'look' )
					->label( 'Look' )
					->default( 'filled' )
					->options( [
						Preset_Option::make( 'filled' )
							->label( 'Filled' )
							->style( 'label', $this->color_style( 'hover' ) ),
					] )
			);

		// Act.
		$built = $section->build();

		// Assert.
		$this->assertSame( [
			'section' => 'Button',
			'fields' => [
				[
					'label' => 'Gap',
					'style_prop' => 'gap',
					'targets' => [ 'root', 'icon_box' ],
				],
				[
					'id' => 'look',
					'label' => 'Look',
					'default' => 'filled',
					'options' => [
						[
							'id' => 'filled',
							'label' => 'Filled',
							'styles' => [
								'label' => [
									'variants' => [
										[
											'meta' => [
												'breakpoint' => 'desktop',
												'state' => 'hover',
											],
											'props' => [ 'color' => self::COLOR ],
										],
									],
								],
							],
						],
					],
				],
			],
		], $built );
	}

	public function test_build__keeps_only_the_variants_of_an_option_style() {
		// Arrange.
		$option = Preset_Option::make( 'filled' )->style( 'root', $this->color_style( 'focus' )->set_label( 'ignored' ) );

		// Act.
		$styles = $option->build()['styles'];

		// Assert.
		$this->assertSame( [ 'variants' ], array_keys( $styles['root'] ) );
	}

	private function color_style( string $state ): Style_Definition {
		return Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( 'desktop' )->set_state( $state )->add_prop( 'color', self::COLOR )
		);
	}
}
