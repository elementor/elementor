<?php

namespace Elementor\Testing\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Converter_Registry;
use Elementor\Modules\AtomicWidgets\CssConverter\Converters\Gap_Property_Converter;
use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
use Elementor\Modules\AtomicWidgets\CssConverter\Metrics\Null_Failure_Reporter;
use Elementor\Modules\AtomicWidgets\PropTypes\Layout_Direction_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Gap_Property_Converter extends TestCase {

	public function test_convert__single_value_emits_size_prop() {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => '16px' ] );

		// Assert.
		$prop_value = $context->get_prop( 'gap' );

		$this->assertTrue( $converted );
		$this->assertSame(
			[
				'$$type' => 'size',
				'value' => [
					'size' => 16,
					'unit' => 'px',
				],
			],
			$prop_value
		);
		$this->assertTrue( Size_Prop_Type::make()->validate( $prop_value ) );
	}

	public function test_convert__two_values_emit_layout_direction_prop() {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => '10px 20px' ] );

		// Assert.
		$prop_value = $context->get_prop( 'gap' );

		$this->assertTrue( $converted );
		$this->assertSame(
			[
				'$$type' => 'layout-direction',
				'value' => [
					'row' => [
						'$$type' => 'size',
						'value' => [
							'size' => 10,
							'unit' => 'px',
						],
					],
					'column' => [
						'$$type' => 'size',
						'value' => [
							'size' => 20,
							'unit' => 'px',
						],
					],
				],
			],
			$prop_value
		);
		$this->assertTrue( Layout_Direction_Prop_Type::make()->validate( $prop_value ) );
	}

	public function test_convert__two_values_keep_css_functions_and_variables_intact() {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => 'calc(1rem + 4px) var(--space-lg)' ] );

		// Assert.
		$prop_value = $context->get_prop( 'gap' );

		$this->assertTrue( $converted );
		$this->assertSame(
			[
				'$$type' => 'layout-direction',
				'value' => [
					'row' => [
						'$$type' => 'size',
						'value' => [
							'size' => 'calc(1rem + 4px)',
							'unit' => 'custom',
						],
					],
					'column' => [
						'$$type' => 'size',
						'value' => [
							'size' => 'var(--space-lg)',
							'unit' => 'custom',
						],
					],
				],
			],
			$prop_value
		);
		$this->assertTrue( Layout_Direction_Prop_Type::make()->validate( $prop_value ) );
	}

	public function test_convert__two_values_support_unitless_zero() {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => '0 2rem' ] );

		// Assert.
		$this->assertTrue( $converted );
		$this->assertSame(
			[
				'$$type' => 'layout-direction',
				'value' => [
					'row' => [
						'$$type' => 'size',
						'value' => [
							'size' => 0,
							'unit' => 'px',
						],
					],
					'column' => [
						'$$type' => 'size',
						'value' => [
							'size' => 2,
							'unit' => 'rem',
						],
					],
				],
			],
			$context->get_prop( 'gap' )
		);
	}

	public function test_convert__null_resets_gap() {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => null ] );

		// Assert.
		$this->assertTrue( $converted );
		$this->assertNull( $context->get_prop( 'gap' ) );
	}

	/**
	 * @dataProvider declined_values
	 */
	public function test_convert__declines_unrepresentable_value( string $value ) {
		// Arrange.
		$converter = new Gap_Property_Converter();
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'gap', 'value' => $value ] );

		// Assert.
		$this->assertFalse( $converted );
		$this->assertFalse( $context->has_prop( 'gap' ) );
	}

	public function declined_values(): array {
		return [
			'empty' => [ '   ' ],
			'keyword normal' => [ 'normal' ],
			'one bad token among good' => [ '10px banana' ],
			'too many values' => [ '10px 20px 30px' ],
		];
	}

	public function test_dispatcher__two_value_gap_lands_in_props() {
		// Arrange.
		$dispatcher = $this->make_dispatcher();

		// Act.
		$result = $dispatcher->convert( 'gap: 10px 20px;' );

		// Assert.
		$this->assertSame(
			[
				'gap' => [
					'$$type' => 'layout-direction',
					'value' => [
						'row' => [ '$$type' => 'size', 'value' => [ 'size' => 10, 'unit' => 'px' ] ],
						'column' => [ '$$type' => 'size', 'value' => [ 'size' => 20, 'unit' => 'px' ] ],
					],
				],
			],
			$result['props']
		);
		$this->assertSame( '', $result['customCss'] );
	}

	public function test_dispatcher__declined_value_is_delegated_to_custom_css() {
		// Arrange.
		$dispatcher = $this->make_dispatcher();

		// Act.
		$result = $dispatcher->convert( 'gap: 10px 20px 30px;' );

		// Assert.
		$this->assertSame( [], $result['props'] );
		$this->assertSame( 'gap: 10px 20px 30px;', $result['customCss'] );
	}

	private function make_dispatcher(): Css_Converter {
		$registry = ( new Converter_Registry() )
			->register( new Gap_Property_Converter() );

		return new Css_Converter( $registry, new Null_Failure_Reporter() );
	}
}
