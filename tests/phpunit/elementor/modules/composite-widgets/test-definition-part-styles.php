<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Definitions\Definition_Part_Styles;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Definition_Part_Styles extends Elementor_Test_Base {

	public function test_map__passes_each_part_style_with_its_validation_path() {
		// Arrange.
		$definition = [
			'template' => [ 'id' => 'root' ],
			'style' => [
				'defaults' => [ 'root' => 'a' ],
				'sections' => [
					[
						'section' => 'Layout',
						'fields' => [ [ 'label' => 'Gap', 'style_prop' => 'gap', 'targets' => [ 'root' ] ] ],
					],
					[
						'section' => 'Card',
						'fields' => [
							[ 'label' => 'Gap', 'style_prop' => 'gap', 'targets' => [ 'root' ] ],
							[
								'id' => 'tone',
								'options' => [
									[ 'id' => 'light', 'styles' => [ 'root' => 'b', 'title' => 'c' ] ],
									[ 'id' => 'dark', 'styles' => [ 'title' => 'd' ] ],
								],
							],
						],
					],
				],
			],
		];
		$paths = [];

		// Act.
		$mapped = Definition_Part_Styles::map( $definition, function ( $part_style, string $path ) use ( &$paths ) {
			$paths[] = $path;

			return strtoupper( $part_style );
		} );

		// Assert.
		$preset = $mapped['style']['sections'][1]['fields'][1];

		$this->assertSame( [
			'style.defaults.root',
			'style.sections.1.fields.1.options.0.styles.root',
			'style.sections.1.fields.1.options.0.styles.title',
			'style.sections.1.fields.1.options.1.styles.title',
		], $paths );
		$this->assertSame( 'A', $mapped['style']['defaults']['root'] );
		$this->assertSame( [ 'root' => 'B', 'title' => 'C' ], $preset['options'][0]['styles'] );
		$this->assertSame( 'D', $preset['options'][1]['styles']['title'] );
		$this->assertSame( $definition['style']['sections'][0], $mapped['style']['sections'][0] );
		$this->assertSame( $definition['template'], $mapped['template'] );
		$this->assertSame( 'a', $definition['style']['defaults']['root'] );
	}

	public function test_map__leaves_malformed_entries_for_validation() {
		// Arrange.
		$definition = [
			'style' => [
				'defaults' => 'not-a-map',
				'sections' => [
					'not-a-section',
					[ 'section' => 'No fields' ],
					[
						'section' => 'Card',
						'fields' => [
							'not-a-preset',
							[ 'id' => 'no-options' ],
							[ 'id' => 'not-a-list', 'options' => 'x' ],
							[ 'id' => 'tone', 'options' => [ 'not-an-option', [ 'id' => 'no-styles' ], [ 'id' => 'ok', 'styles' => [ 'root' => 'x' ] ] ] ],
						],
					],
				],
			],
		];
		$paths = [];

		// Act.
		$mapped = Definition_Part_Styles::map( $definition, function ( $part_style, string $path ) use ( &$paths ) {
			$paths[] = $path;

			return $part_style;
		} );

		// Assert.
		$this->assertSame( [ 'style.sections.2.fields.3.options.2.styles.root' ], $paths );
		$this->assertSame( $definition, $mapped );
	}

	public function test_map__returns_a_definition_without_styles_as_is() {
		// Arrange.
		$definition = [ 'style' => 'not-a-map' ];

		// Act.
		$mapped = Definition_Part_Styles::map( $definition, fn () => $this->fail( 'No part style to map.' ) );

		// Assert.
		$this->assertSame( $definition, $mapped );
	}
}
