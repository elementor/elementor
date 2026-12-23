<?php

use Elementor\Modules\Interactions\Props\Code_Effect_Ref_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validators
 */
class Test_Code_Effect_Value extends TestCase {
	use Interactions_Utils;

	private function animation_value_with_effect( string $effect, ?array $code_effect = null ): array {
		$value = $this->create_animation( [ 'effect' => $effect ] )['value'];

		if ( null !== $code_effect ) {
			$value['code_effect'] = $code_effect;
		}

		return $value;
	}

	public function test_is_valid__returns_true_when_effect_is_not_code() {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'fade' );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_is_valid__returns_false_when_effect_is_code_but_code_effect_missing() {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'code' );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_is_valid__returns_false_when_effect_is_code_and_code_effect_invalid() {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'code', $this->create_code_effect( [] ) );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_is_valid__returns_true_when_effect_is_code_and_code_effect_valid() {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'code', $this->create_code_effect() );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_is_valid__ignores_code_effect_when_effect_is_not_code() {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'fade', $this->create_code_effect( [] ) );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_is_valid__returns_true_when_effect_is_code_and_code_effect_is_a_valid_ref() {
		// Arrange.
		$ref = $this->create_code_effect_ref( 'effect_1-A', [ $this->create_code_effect_param() ] );
		$animation_value = $this->animation_value_with_effect( 'code', $ref );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertTrue( $result );
	}

	/**
	 * @dataProvider invalid_refs
	 */
	public function test_is_valid__returns_false_when_the_ref_is_invalid( string $ref ) {
		// Arrange.
		$animation_value = $this->animation_value_with_effect( 'code', $this->create_code_effect_ref( $ref ) );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertFalse( $result );
	}

	public function invalid_refs(): array {
		return [
			'empty' => [ '' ],
			'path traversal' => [ '../effect' ],
			'spaces' => [ 'effect 1' ],
			'too long' => [ str_repeat( 'a', Code_Effect_Ref_Prop_Type::MAX_REF_LENGTH + 1 ) ],
		];
	}

	public function test_is_valid__returns_false_when_the_ref_has_no_ref_value() {
		// Arrange.
		$ref = [ '$$type' => 'code-effect-ref', 'value' => [] ];
		$animation_value = $this->animation_value_with_effect( 'code', $ref );

		// Act.
		$result = Code_Effect_Value::is_valid( $animation_value );

		// Assert.
		$this->assertFalse( $result );
	}
}
