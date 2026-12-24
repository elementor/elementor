<?php

use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Code_Refs extends Elementor_Test_Base {
	use Interactions_Utils;

	private function item( string $id, array $options ): array {
		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['code_effect'] = $this->create_code_effect( $options );

		return $this->create_interaction_item( $id, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );
	}

	private function elements( array $items ): array {
		return [ [
			'id' => 'a',
			'elType' => 'e-flexbox',
			'interactions' => wp_json_encode( $this->create_interactions_list_array( $items ) ),
			'elements' => [],
		] ];
	}

	private function options_of( array $elements ): array {
		$saved = json_decode( $elements[0]['interactions'], true );

		return $saved['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'];
	}

	private function inline_option( string $code ): array {
		return $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] );
	}

	public function test_store_in_elements__swaps_every_option_code_for_its_hash() {
		// Arrange.
		$elements = $this->elements( [ $this->item( 'code-1', [ $this->inline_option( 'one()' ), $this->inline_option( 'two()' ) ] ) ] );

		// Act.
		$result = Code_Effect_Code_Refs::store_in_elements( $elements );

		// Assert.
		$options = $this->options_of( $result );
		$this->assertSame( Code_Ref_Prop_Type::make_ref( hash( 'sha256', 'one()' ) ), $options[0]['value']['code'] );
		$this->assertSame( Code_Ref_Prop_Type::make_ref( hash( 'sha256', 'two()' ) ), $options[1]['value']['code'] );
		$this->assertSame( 'one()', Code_Effect_Source_Store::get( hash( 'sha256', 'one()' ) ) );
		$this->assertStringNotContainsString( 'one()', $result[0]['interactions'] );
	}

	public function test_inline_in_elements__restores_the_code_of_stored_refs() {
		// Arrange.
		$stored = Code_Effect_Code_Refs::store_in_elements( $this->elements( [ $this->item( 'code-1', [ $this->inline_option( 'one()' ) ] ) ] ) );

		// Act.
		$result = Code_Effect_Code_Refs::inline_in_elements( $stored );

		// Assert.
		$this->assertSame( [ '$$type' => 'code', 'value' => 'one()' ], $this->options_of( $result )[0]['value']['code'] );
	}

	public function test_inline_in_elements__keeps_a_ref_whose_code_is_missing() {
		// Arrange.
		$ref = Code_Ref_Prop_Type::make_ref( hash( 'sha256', 'never stored' ) );
		$elements = $this->elements( [ $this->item( 'code-1', [ $this->create_code_effect_option( [ 'code' => $ref ] ) ] ) ] );

		// Act.
		$result = Code_Effect_Code_Refs::inline_in_elements( $elements );

		// Assert.
		$this->assertSame( $ref, $this->options_of( $result )[0]['value']['code'] );
	}

	public function test_store_in_elements__leaves_other_effects_untouched() {
		// Arrange.
		$fade = $this->create_interaction_item( 'fade-1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $this->create_animation(),
		] );
		$elements = $this->elements( [ $fade ] );

		// Act.
		$result = Code_Effect_Code_Refs::store_in_elements( $elements );

		// Assert.
		$this->assertSame( $elements, $result );
	}

	public function test_has_unknown_ref__detects_only_refs_without_stored_code() {
		// Arrange.
		$known = Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::put( 'known()' ) );
		$unknown = Code_Ref_Prop_Type::make_ref( hash( 'sha256', 'never stored' ) );

		// Act & Assert.
		$this->assertFalse( Code_Effect_Code_Refs::has_unknown_ref( $this->item( 'a', [ $this->create_code_effect_option( [ 'code' => $known ] ) ] ) ) );
		$this->assertTrue( Code_Effect_Code_Refs::has_unknown_ref( $this->item( 'a', [ $this->create_code_effect_option( [ 'code' => $unknown ] ) ] ) ) );
		$this->assertFalse( Code_Effect_Code_Refs::has_unknown_ref( $this->item( 'a', [ $this->inline_option( 'inline()' ) ] ) ) );
	}

	public function test_get_option_hash__is_the_same_for_inline_code_and_its_ref() {
		// Arrange.
		$ref_option = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( hash( 'sha256', 'one()' ) ) ] );

		// Act & Assert.
		$this->assertSame( Code_Effect_Code_Refs::get_option_hash( $ref_option ), Code_Effect_Code_Refs::get_option_hash( $this->inline_option( 'one()' ) ) );
	}
}
