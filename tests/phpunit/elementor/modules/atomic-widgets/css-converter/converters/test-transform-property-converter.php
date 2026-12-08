<?php

namespace Elementor\Testing\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Converters\Transform_Property_Converter;
use Elementor\Modules\AtomicWidgets\PropsResolver\Props_Resolver_Context;
use Elementor\Modules\AtomicWidgets\PropsResolver\Transformers\Styles\Transform_Rotate_Transformer;
use Elementor\Modules\AtomicWidgets\PropsResolver\Transformers\Styles\Transform_Skew_Transformer;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Rotate_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Skew_Prop_Type;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Transform_Property_Converter extends TestCase {
	private Transform_Property_Converter $converter;
	private Conversion_Context $context;

	public function setUp(): void {
		$this->converter = new Transform_Property_Converter();
		$this->context   = new Conversion_Context( [] );
	}

	public function test_convert__translate_single_arg_emits_move_with_zero_y_z() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'translate(50%)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-move', $fn['$$type'] );
		$this->assertSame( '%', $fn['value']['x']['value']['unit'] );
		$this->assertSame( 'px', $fn['value']['y']['value']['unit'] );
		$this->assertEquals( 0, $fn['value']['y']['value']['size'] );
	}

	public function test_convert__translateX_emits_move_with_x_set() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'translateX(10px)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-move', $fn['$$type'] );
		$this->assertEquals( 10, $fn['value']['x']['value']['size'] );
		$this->assertSame( 'px', $fn['value']['x']['value']['unit'] );
		$this->assertEquals( 0, $fn['value']['y']['value']['size'] );
		$this->assertEquals( 0, $fn['value']['z']['value']['size'] );
	}

	public function test_convert__scale_single_arg_applies_to_x_and_y() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'scale(1.5)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-scale', $fn['$$type'] );
		$this->assertSame( 1.5, $fn['value']['x']['value'] );
		$this->assertSame( 1.5, $fn['value']['y']['value'] );
		$this->assertSame( 1.0, $fn['value']['z']['value'] );
	}

	public function test_convert__scaleX_sets_x_only() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'scaleX(2)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-scale', $fn['$$type'] );
		$this->assertSame( 2.0, $fn['value']['x']['value'] );
		$this->assertSame( 1.0, $fn['value']['y']['value'] );
		$this->assertSame( 1.0, $fn['value']['z']['value'] );
	}

	public function test_convert__rotate_emits_rotate_on_z_axis() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'rotate(45deg)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-rotate', $fn['$$type'] );
		$this->assertEquals( 45, $fn['value']['z']['value']['size'] );
		$this->assertSame( 'deg', $fn['value']['z']['value']['unit'] );
		$this->assertEquals( 0, $fn['value']['x']['value']['size'] );
	}

	public function test_convert__rotateY_with_rad_unit() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'rotateY(1.5rad)' ) );

		// Assert.
		$this->assertTrue( $result );
		$fn = $this->first_function();
		$this->assertSame( 'transform-rotate', $fn['$$type'] );
		$this->assertSame( 'rad', $fn['value']['y']['value']['unit'] );
	}

	public function test_convert__multiple_functions_chained() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'translateX(10px) rotate(45deg) scale(1.5)' ) );

		// Assert.
		$this->assertTrue( $result );
		$prop = $this->context->get_prop( 'transform' );
		$functions = $prop['value']['transform-functions']['value'];
		$this->assertCount( 3, $functions );
		$this->assertSame( 'transform-move', $functions[0]['$$type'] );
		$this->assertSame( 'transform-rotate', $functions[1]['$$type'] );
		$this->assertSame( 'transform-scale', $functions[2]['$$type'] );
	}

	public function test_convert__rendered_rotate_sequence_becomes_one_rotate() {
		// Arrange.
		$css = ( new Transform_Rotate_Transformer() )->transform(
			[ 'x' => '10deg', 'y' => '20deg', 'z' => '0.5turn' ],
			Props_Resolver_Context::make()
		);

		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $css ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertSame( 'rotateX(10deg) rotateY(20deg) rotateZ(0.5turn)', $css );
		$this->assertEquals( [ $this->rotate( 10, 20, 0.5, 'turn' ) ], $this->functions() );
	}

	public function test_convert__rotate_sequence_merges_between_other_functions() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'translateX(10px) rotateX(1deg) rotateY(2deg) rotateZ(3deg) scale(2)' ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertSame(
			[ 'transform-move', 'transform-rotate', 'transform-scale' ],
			array_column( $this->functions(), '$$type' )
		);
		$this->assertEquals( $this->rotate( 1, 2, 3 ), $this->functions()[1] );
	}

	/** @dataProvider separate_rotates_provider */
	public function test_convert__keeps_rotates_separate_unless_in_rendered_order( string $value, int $expected_count ) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $value ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertCount( $expected_count, $this->functions() );
	}

	public static function separate_rotates_provider(): array {
		return [
			'reordered'        => [ 'rotateZ(3deg) rotateY(2deg) rotateX(1deg)', 3 ],
			'not consecutive'  => [ 'rotateX(1deg) scale(2) rotateY(2deg) rotateZ(3deg)', 4 ],
			'rotate, not Z'    => [ 'rotateX(1deg) rotateY(2deg) rotate(3deg)', 3 ],
			'only two axes'    => [ 'rotateX(1deg) rotateY(2deg)', 2 ],
		];
	}

	public function test_convert__declines_a_rotate_sequence_with_an_invalid_angle() {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( 'rotateX(1deg) rotateY(2px) rotateZ(3deg)' ) );

		// Assert.
		$this->assertFalse( $result );
		$this->assertNull( $this->context->get_prop( 'transform' ) );
	}

	public function test_convert__rendered_skew_converts_back() {
		// Arrange.
		$css = ( new Transform_Skew_Transformer() )->transform(
			[ 'x' => '10deg', 'y' => '-5deg' ],
			Props_Resolver_Context::make()
		);

		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $css ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertSame( 'skew(10deg, -5deg)', $css );
		$this->assertEquals( [ $this->skew( 10, -5 ) ], $this->functions() );
	}

	/** @dataProvider skew_provider */
	public function test_convert__skew_functions( string $value, array $expected ) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $value ) );

		// Assert.
		$this->assertTrue( $result );
		$this->assertEquals( [ $this->skew( ...$expected ) ], $this->functions() );
	}

	public static function skew_provider(): array {
		return [
			'skew one arg'  => [ 'skew(10deg)', [ 10, 0 ] ],
			'skew two args' => [ 'skew(10deg, 0.1rad)', [ 10, 0.1, 'rad' ] ],
			'skewX'         => [ 'skewX(15deg)', [ 15, 0 ] ],
			'skewY'         => [ 'skewY(15deg)', [ 0, 15 ] ],
		];
	}

	/** @dataProvider declining_provider */
	public function test_convert__declines_unsupported_functions( string $value ) {
		// Act.
		$result = $this->converter->convert( $this->context, $this->rule( $value ) );

		// Assert.
		$this->assertFalse( $result );
		$this->assertNull( $this->context->get_prop( 'transform' ) );
	}

	public static function declining_provider(): array {
		return [
			'matrix'         => [ 'matrix(1,0,0,1,0,0)' ],
			'perspective fn' => [ 'perspective(500px)' ],
			'skew three args' => [ 'skew(1deg, 2deg, 3deg)' ],
			'skew length'    => [ 'skewX(10px)' ],
			'rotate3d'       => [ 'rotate3d(1,0,0,45deg)' ],
			'invalid unit'   => [ 'translateX(10s)' ],
			'non-numeric scale' => [ 'scale(foo)' ],
		];
	}

	private function first_function(): array {
		$prop = $this->context->get_prop( 'transform' );
		return $prop['value']['transform-functions']['value'][0];
	}

	private function functions(): array {
		return $this->context->get_prop( 'transform' )['value']['transform-functions']['value'];
	}

	private function rotate( $x, $y, $z, string $z_unit = 'deg' ): array {
		return Transform_Rotate_Prop_Type::generate( [
			'x' => Size_Prop_Type::generate( [ 'size' => $x, 'unit' => 'deg' ] ),
			'y' => Size_Prop_Type::generate( [ 'size' => $y, 'unit' => 'deg' ] ),
			'z' => Size_Prop_Type::generate( [ 'size' => $z, 'unit' => $z_unit ] ),
		] );
	}

	private function skew( $x, $y, string $y_unit = 'deg' ): array {
		return Transform_Skew_Prop_Type::generate( [
			'x' => Size_Prop_Type::generate( [ 'size' => $x, 'unit' => 'deg' ] ),
			'y' => Size_Prop_Type::generate( [ 'size' => $y, 'unit' => $y_unit ] ),
		] );
	}

	private function rule( string $value ): array {
		return [ 'property' => 'transform', 'value' => $value, 'declaration' => "transform: $value" ];
	}
}
