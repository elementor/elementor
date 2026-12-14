<?php

namespace Elementor\Testing\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Converters\Object_Position_Property_Converter;
use Elementor\Modules\AtomicWidgets\PropTypes\Position_Prop_Type;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Object_Position_Property_Converter extends TestCase {
	private Object_Position_Property_Converter $converter;
	private Conversion_Context $context;

	public function setUp(): void {
		$this->converter = new Object_Position_Property_Converter();
		$this->context   = new Conversion_Context( [] );
	}

	/** @dataProvider named_position_provider */
	public function test_convert__named_position_emits_string_prop_value( string $input, string $expected ) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $input ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertSame( [ '$$type' => 'string', 'value' => $expected ], $this->context->get_prop( 'object-position' ) );
	}

	public static function named_position_provider(): array {
		return [
			'center center'     => [ 'center center', 'center center' ],
			'top left'          => [ 'top left', 'top left' ],
			'bottom right'      => [ 'bottom right', 'bottom right' ],
			'top center'        => [ 'top center', 'top center' ],
			'single center'     => [ 'center', 'center center' ],
			'single top'        => [ 'top', 'top center' ],
			'single bottom'     => [ 'bottom', 'bottom center' ],
			'single left'       => [ 'left', 'center left' ],
			'single right'      => [ 'right', 'center right' ],
			'left top swap'     => [ 'left top', 'top left' ],
			'left center swap'  => [ 'left center', 'center left' ],
			'left bottom swap'  => [ 'left bottom', 'bottom left' ],
			'right top swap'    => [ 'right top', 'top right' ],
			'right center swap' => [ 'right center', 'center right' ],
			'right bottom swap' => [ 'right bottom', 'bottom right' ],
			'center top swap'   => [ 'center top', 'top center' ],
			'center bottom swap' => [ 'center bottom', 'bottom center' ],
			'uppercase pair'    => [ 'Left  Top', 'top left' ],
		];
	}

	/** @dataProvider coordinate_position_provider */
	public function test_convert__coordinate_position_emits_position_prop_value(
		string $input,
		$expected_x_size,
		string $expected_x_unit,
		$expected_y_size,
		string $expected_y_unit
	) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $input ) );

		// Assert.
		$prop = $this->context->get_prop( 'object-position' );

		$this->assertTrue( $result );
		$this->assertSame(
			[
				'$$type' => 'object-position',
				'value' => [
					'x' => [
						'$$type' => 'size',
						'value' => [
							'size' => $expected_x_size,
							'unit' => $expected_x_unit,
						],
					],
					'y' => [
						'$$type' => 'size',
						'value' => [
							'size' => $expected_y_size,
							'unit' => $expected_y_unit,
						],
					],
				],
			],
			$prop
		);
		$this->assertTrue( Position_Prop_Type::make()->validate( $prop ) );
	}

	public static function coordinate_position_provider(): array {
		return [
			'percentage pair'         => [ '50% 30%', 50, '%', 30, '%' ],
			'pixel pair'              => [ '10px 20px', 10, 'px', 20, 'px' ],
			'single percentage'       => [ '25%', 25, '%', 50, '%' ],
			'single length'           => [ '12px', 12, 'px', 50, '%' ],
			'center with percentage'  => [ 'center 20%', 50, '%', 20, '%' ],
			'left with length'        => [ 'left 10px', 0, '%', 10, 'px' ],
			'right with zero'         => [ 'right 0', 100, '%', 0, 'px' ],
			'percentage with top'     => [ '50% top', 50, '%', 0, '%' ],
			'length with bottom'      => [ '20px bottom', 20, 'px', 100, '%' ],
			'length with center'      => [ '15px center', 15, 'px', 50, '%' ],
		];
	}

	/** @dataProvider declining_provider */
	public function test_convert__declines_unsupported_values( string $value ) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $value ) );

		// Assert.
		$this->assertFalse( $result );
		$this->assertNull( $this->context->get_prop( 'object-position' ) );
	}

	public static function declining_provider(): array {
		return [
			'empty'                  => [ '   ' ],
			'auto'                   => [ 'auto' ],
			'three tokens'           => [ '10px 20px 30px' ],
			'non-size second token'  => [ '10px banana' ],
			'unknown keyword pair'   => [ 'left middle' ],
			'conflicting horizontal' => [ 'left right' ],
			'conflicting vertical'   => [ 'top bottom' ],
			'vertical keyword first with length' => [ 'top 20%' ],
			'length with horizontal keyword'     => [ '50% left' ],
			'single var'                         => [ 'var(--object-position)' ],
			'single env'                         => [ 'env(safe-area-inset-left)' ],
			'angle unit'                         => [ '90deg' ],
			'time unit pair'                     => [ '2s 3ms' ],
			'grid fr unit'                       => [ '1fr 2fr' ],
			'unsupported viewport unit'          => [ '10vmin 20vmax' ],
		];
	}

	private function rule( string $value ): array {
		return [ 'property' => 'object-position', 'value' => $value ];
	}
}
