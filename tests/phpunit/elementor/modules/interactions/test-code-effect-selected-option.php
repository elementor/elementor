<?php

use Elementor\Modules\Interactions\Code_Effect_Selected_Option;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Selected_Option extends TestCase {
	use Interactions_Utils;

	private function option( string $name ): array {
		return $this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => $name ] ] );
	}

	private function code_item( array $options, $selected = null ): array {
		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['code_effect'] = $this->create_code_effect( $options, $selected );

		return $this->create_interaction_item( 'code-1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );
	}

	private function effect_of( array $item ): array {
		return $item['value']['animation']['value']['code_effect']['value'];
	}

	public function test_keep_selected__keeps_only_the_selected_option() {
		// Arrange.
		$items = [ $this->code_item( [ $this->option( 'A' ), $this->option( 'B' ), $this->option( 'C' ) ], 1 ) ];

		// Act.
		$effect = $this->effect_of( Code_Effect_Selected_Option::keep_selected( $items )[0] );

		// Assert.
		$this->assertCount( 1, $effect['options']['value'] );
		$this->assertSame( 'B', $effect['options']['value'][0]['value']['name']['value'] );
		$this->assertSame( 0, $effect['selected']['value'] );
	}

	public function test_keep_selected__falls_back_to_the_first_option_when_selected_is_out_of_range() {
		// Arrange.
		$items = [ $this->code_item( [ $this->option( 'A' ), $this->option( 'B' ) ], 5 ) ];

		// Act.
		$effect = $this->effect_of( Code_Effect_Selected_Option::keep_selected( $items )[0] );

		// Assert.
		$this->assertSame( 'A', $effect['options']['value'][0]['value']['name']['value'] );
	}

	public function test_keep_selected__defaults_to_the_first_option_without_selected() {
		// Arrange.
		$items = [ $this->code_item( [ $this->option( 'A' ), $this->option( 'B' ) ] ) ];

		// Act.
		$effect = $this->effect_of( Code_Effect_Selected_Option::keep_selected( $items )[0] );

		// Assert.
		$this->assertSame( 'A', $effect['options']['value'][0]['value']['name']['value'] );
	}

	public function test_key_for__returns_md5_of_code() {
		$code = '({ element }) => {}';
		$this->assertSame( md5( $code ), Code_Effect_Selected_Option::key_for( $code ) );
	}

	public function test_keep_selected_for_frontend__adds_key_to_the_kept_option() {
		$code = '({ element, params, fx }) => { fx.animate( element, { scale: params.scale } ); }';
		$option = $this->create_code_effect_option( [
			'code' => [ '$$type' => 'code', 'value' => $code ],
		] );
		$items = [ $this->code_item( [ $option, $this->option( 'Other' ) ], 0 ) ];

		$result = Code_Effect_Selected_Option::keep_selected_for_frontend( $items );
		$kept = $result[0]['value']['animation']['value']['code_effect']['value']['options']['value'][0];

		$this->assertSame( md5( $code ), $kept['value']['key']['value'] );
		$this->assertSame( 'string', $kept['value']['key']['$$type'] );
	}

	public function test_keep_selected_for_frontend__keys_the_option_kept_for_an_out_of_range_selected() {
		// Arrange.
		$first_code = '() => "first"';
		$second_code = '() => "second"';
		$options = [
			$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $first_code ] ] ),
			$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $second_code ] ] ),
		];
		$items = [ $this->code_item( $options, 5 ) ];

		// Act.
		$kept = $this->effect_of( Code_Effect_Selected_Option::keep_selected_for_frontend( $items )[0] )['options']['value'][0];

		// Assert.
		$this->assertSame( $first_code, $kept['value']['code']['value'] );
		$this->assertSame( md5( $first_code ), $kept['value']['key']['value'] );
	}

	public function test_keep_selected__leaves_items_without_a_code_effect_unchanged() {
		// Arrange.
		$items = [
			$this->create_interaction_item( 'fade-1', [
				'trigger' => $this->create_trigger( 'load' ),
				'animation' => $this->create_animation(),
			] ),
		];

		// Act.
		$result = Code_Effect_Selected_Option::keep_selected( $items );

		// Assert.
		$this->assertSame( $items, $result );
	}
}
