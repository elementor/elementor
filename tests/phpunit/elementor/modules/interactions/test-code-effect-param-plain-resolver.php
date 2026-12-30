<?php

use Elementor\Modules\Interactions\PlainResolvers\Code_Effect_Param_Plain_Resolver;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\PlainResolvers
 */
class Test_Code_Effect_Param_Plain_Resolver extends TestCase {

	private function plain_param( array $overrides = [] ): array {
		return array_merge( [
			'key' => 'scale',
			'label' => 'Scale',
			'control' => 'size',
			'value' => 1.2,
			'default' => 1.1,
			'min' => 1,
			'max' => 2,
			'step' => 0.05,
			'units' => [ 'px' ],
		], $overrides );
	}

	private function resolve( array $plain ) {
		return ( new Code_Effect_Param_Plain_Resolver() )->resolve( $plain );
	}

	public function test_resolve__keeps_floats_for_unitless_size_controls() {
		// Arrange.
		$plain = $this->plain_param();

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( 'code-effect-param', $result['$$type'] );
		$this->assertSame( [ '$$type' => 'size', 'value' => [ 'size' => 1.2, 'unit' => 'px' ] ], $result['value']['value'] );
		$this->assertSame( [ '$$type' => 'size', 'value' => [ 'size' => 1.1, 'unit' => 'px' ] ], $result['value']['default'] );
		$this->assertSame( [ '$$type' => 'number', 'value' => 1.0 ], $result['value']['min'] );
		$this->assertSame( [ '$$type' => 'number', 'value' => 0.05 ], $result['value']['step'] );
	}

	public function test_resolve__types_a_size_control_value_as_size() {
		// Arrange.
		$plain = $this->plain_param( [
			'control' => 'size',
			'value' => [ 'size' => 1.5, 'unit' => 'ms' ],
			'default' => 600,
			'min' => 0,
			'max' => 2000,
			'units' => [ 'ms', 's' ],
		] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'size', 'value' => [ 'size' => 1.5, 'unit' => 'ms' ] ], $result['value']['value'] );
		$this->assertSame( [ '$$type' => 'size', 'value' => [ 'size' => 600.0, 'unit' => 'ms' ] ], $result['value']['default'] );
		$this->assertSame( 'string-array', $result['value']['units']['$$type'] );
		$this->assertTrue( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__keeps_a_number_control_value_numeric() {
		// Arrange.
		$plain = $this->plain_param( [ 'key' => 'COLUMNS', 'control' => 'number', 'value' => 4, 'default' => 3, 'min' => 1, 'max' => 12, 'step' => 1 ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'number', 'value' => 4.0 ], $result['value']['value'] );
		$this->assertTrue( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__produces_a_number_control_that_validation_refuses_for_an_off_list_name() {
		// Arrange.
		$plain = $this->plain_param( [ 'key' => 'DURATION', 'control' => 'number', 'value' => 2, 'default' => 2, 'min' => 1, 'max' => 12 ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertFalse( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__types_a_color_control_value_as_color() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'color', 'value' => '#ff0000', 'default' => '#00ff00' ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'color', 'value' => '#ff0000' ], $result['value']['value'] );
		$this->assertSame( [ '$$type' => 'color', 'value' => '#00ff00' ], $result['value']['default'] );
	}

	public function test_resolve__types_a_switch_control_value_as_boolean() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'switch', 'value' => false, 'default' => true ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'boolean', 'value' => false ], $result['value']['value'] );
		$this->assertSame( [ '$$type' => 'boolean', 'value' => true ], $result['value']['default'] );
	}

	public function test_resolve__types_select_options_as_a_string_array() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'select', 'value' => 'b', 'default' => 'a', 'options' => [ 'a', 'b' ] ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'string', 'value' => 'b' ], $result['value']['value'] );
		$this->assertSame( 'string-array', $result['value']['options']['$$type'] );
		$this->assertCount( 2, $result['value']['options']['value'] );
	}

	public function test_resolve__keeps_an_untypable_value_under_its_real_type() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'size', 'value' => 'abc' ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( [ '$$type' => 'string', 'value' => 'abc' ], $result['value']['value'] );
		$this->assertFalse( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__keeps_a_non_scalar_value_under_its_real_type() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'text', 'value' => [ 'a' ] ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertSame( 'array', $result['value']['value']['$$type'] );
		$this->assertFalse( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__omits_a_null_value() {
		// Arrange.
		$plain = $this->plain_param( [ 'value' => null ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertArrayNotHasKey( 'value', $result['value'] );
		$this->assertTrue( Code_Effect_Param_Prop_Type::make()->validate( $result ) );
	}

	public function test_resolve__returns_null_for_an_unknown_control() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => 'dial' ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_resolve__returns_null_when_the_key_is_missing() {
		// Arrange.
		$plain = $this->plain_param();
		unset( $plain['key'] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_resolve__returns_null_for_a_non_string_control() {
		// Arrange.
		$plain = $this->plain_param( [ 'control' => [ 'size' ] ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_resolve__returns_null_for_a_non_string_key() {
		// Arrange.
		$plain = $this->plain_param( [ 'key' => [ 'scale' ] ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_resolve__returns_null_for_a_non_string_label() {
		// Arrange.
		$plain = $this->plain_param( [ 'label' => [ 'Scale' ] ] );

		// Act.
		$result = $this->resolve( $plain );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_resolve__passes_a_typed_value_through() {
		// Arrange.
		$typed = [ '$$type' => 'code-effect-param', 'value' => [] ];

		// Act.
		$result = $this->resolve( $typed );

		// Assert.
		$this->assertSame( $typed, $result );
	}
}
