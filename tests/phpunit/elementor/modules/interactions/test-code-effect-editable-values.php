<?php

use Elementor\Modules\Interactions\Code_Effect_Editable_Values;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Editable_Values extends TestCase {
	use Interactions_Utils;

	private function number( $value ): array {
		return [ '$$type' => 'number', 'value' => $value ];
	}

	private function size( $value ): array {
		return [ '$$type' => 'size', 'value' => [ 'size' => $value, 'unit' => 'px' ] ];
	}

	public function test_merge__takes_the_incoming_selected_and_param_value() {
		// Arrange.
		$stored = $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option() ], 0 );
		$param = $this->create_code_effect_param( [ 'value' => $this->size( 1.8 ) ] );
		$incoming = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $param ] ), $this->create_code_effect_option() ], 1 );

		// Act.
		$result = Code_Effect_Editable_Values::merge( $stored, $incoming );

		// Assert.
		$this->assertSame( $this->number( 1 ), $result['value']['selected'] );
		$this->assertSame( $this->size( 1.8 ), $result['value']['options']['value'][0]['value']['params']['value'][0]['value']['value'] );
	}

	public function test_merge__keeps_the_stored_code_and_param_definition() {
		// Arrange.
		$stored = $this->create_code_effect();
		$changed_option = $this->create_code_effect_option(
			[ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ],
			[ $this->create_code_effect_param( [ 'max' => $this->number( 10 ) ] ) ]
		);

		// Act.
		$result = Code_Effect_Editable_Values::merge( $stored, $this->create_code_effect( [ $changed_option ] ) );

		// Assert.
		$this->assertSame( $stored, $result );
	}

	public function test_merge__matches_params_by_key_not_by_position() {
		// Arrange.
		$first = $this->create_code_effect_param( [ 'key' => [ '$$type' => 'string', 'value' => 'first' ], 'value' => $this->size( 1.1 ) ] );
		$second = $this->create_code_effect_param( [ 'key' => [ '$$type' => 'string', 'value' => 'second' ], 'value' => $this->size( 1.2 ) ] );
		$stored = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $first, $second ] ) ] );
		$swapped_first = $this->create_code_effect_param( [ 'key' => [ '$$type' => 'string', 'value' => 'first' ], 'value' => $this->size( 1.9 ) ] );
		$incoming = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $second, $swapped_first ] ) ] );

		// Act.
		$result = Code_Effect_Editable_Values::merge( $stored, $incoming );

		// Assert.
		$params = $result['value']['options']['value'][0]['value']['params']['value'];
		$this->assertSame( $this->size( 1.9 ), $params[0]['value']['value'] );
		$this->assertSame( $this->size( 1.2 ), $params[1]['value']['value'] );
	}

	public function test_merge__returns_the_stored_effect_for_invalid_incoming_data() {
		// Arrange.
		$stored = $this->create_code_effect();

		// Act & Assert.
		$this->assertSame( $stored, Code_Effect_Editable_Values::merge( $stored, null ) );
		$this->assertSame( $stored, Code_Effect_Editable_Values::merge( $stored, 'invalid' ) );
		$this->assertSame( $stored, Code_Effect_Editable_Values::merge( $stored, [ 'value' => [ 'options' => [ 'value' => 'invalid' ] ] ] ) );
	}

	public function test_has_same_definition__ignores_floats_the_editor_sends_back_as_integers() {
		// Arrange.
		$stored = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $this->create_code_effect_param( [ 'max' => $this->number( 72.0 ) ] ) ] ) ] );
		$sent_back = json_decode( wp_json_encode( $stored ), true );
		$other_max = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $this->create_code_effect_param( [ 'max' => $this->number( 73 ) ] ) ] ) ] );

		// Act & Assert.
		$this->assertTrue( Code_Effect_Editable_Values::has_same_definition( $stored, $sent_back ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, $other_max ) );
	}

	public function test_has_same_definition__ignores_selected_param_values_and_key_order() {
		// Arrange.
		$stored = $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option() ], 0 );
		$edited_param = $this->create_code_effect_param( [ 'value' => $this->size( 1.9 ) ] );
		$incoming = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $edited_param ] ), $this->create_code_effect_option() ], 1 );
		$incoming['value'] = array_reverse( $incoming['value'], true );

		// Act & Assert.
		$this->assertTrue( Code_Effect_Editable_Values::has_same_definition( $stored, $incoming ) );
	}

	public function test_has_same_definition__detects_changed_code_definition_options_and_invalid_data() {
		// Arrange.
		$stored = $this->create_code_effect();
		$changed_code = $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ] ) ] );
		$changed_param = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $this->create_code_effect_param( [ 'max' => $this->number( 10 ) ] ) ] ) ] );
		$more_options = $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option() ] );

		// Act & Assert.
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, $changed_code ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, $changed_param ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, $more_options ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, null ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $stored, [ 'value' => 'invalid' ] ) );
	}

	public function test_has_same_definition__matches_inline_code_with_a_ref_to_the_same_code() {
		// Arrange.
		$code = 'alert(1)';
		$inline = $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] ) ] );
		$ref = $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( $code ) ) ] ) ] );
		$other_ref = $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( 'alert(2)' ) ) ] ) ] );

		// Act & Assert.
		$this->assertTrue( Code_Effect_Editable_Values::has_same_definition( $ref, $inline ) );
		$this->assertTrue( Code_Effect_Editable_Values::has_same_definition( $inline, $ref ) );
		$this->assertFalse( Code_Effect_Editable_Values::has_same_definition( $ref, $other_ref ) );
	}
}
