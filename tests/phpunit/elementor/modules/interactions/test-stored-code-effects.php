<?php

use Elementor\Modules\Interactions\Stored_Code_Effect_Interactions;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Stored_Code_Effect_Interactions extends TestCase {
	use Interactions_Utils;

	private function item( string $id, string $effect, array $animation_overrides = [] ): array {
		return $this->create_interaction_item( $id, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $this->create_animation( array_merge( [ 'effect' => $effect ], $animation_overrides ) ),
		] );
	}

	private function element( string $id, array $items, array $children = [], bool $as_json = false ): array {
		$interactions = $this->create_interactions_list_array( $items );

		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'interactions' => $as_json ? json_encode( $interactions ) : $interactions,
			'elements' => $children,
		];
	}

	public function test_collect_from_elements__returns_code_effect_items_keyed_by_interaction_id() {
		// Arrange.
		$code_item = $this->item( 'code-1', 'code' );
		$elements = [ $this->element( 'a', [ $code_item, $this->item( 'fade-1', 'fade' ) ] ) ];

		// Act.
		$result = Stored_Code_Effect_Interactions::collect_from_elements( $elements );

		// Assert.
		$this->assertSame( [ 'code-1' ], array_keys( $result ) );
		$this->assertEquals( $code_item, $result['code-1'] );
	}

	public function test_collect_from_elements__reads_interactions_stored_as_a_json_string() {
		// Arrange.
		$elements = [ $this->element( 'a', [ $this->item( 'code-1', 'code' ) ], [], true ) ];

		// Act.
		$result = Stored_Code_Effect_Interactions::collect_from_elements( $elements );

		// Assert.
		$this->assertSame( [ 'code-1' ], array_keys( $result ) );
	}

	public function test_collect_from_elements__reads_nested_elements() {
		// Arrange.
		$nested = $this->element( 'child', [ $this->item( 'code-nested', 'code' ) ] );
		$elements = [ $this->element( 'parent', [ $this->item( 'code-parent', 'code' ) ], [ $nested ] ) ];

		// Act.
		$result = Stored_Code_Effect_Interactions::collect_from_elements( $elements );

		// Assert.
		$this->assertEqualsCanonicalizing( [ 'code-parent', 'code-nested' ], array_keys( $result ) );
	}

	public function test_collect_from_elements__ignores_elements_without_interactions_and_invalid_data() {
		// Arrange.
		$elements = [ [ 'id' => 'a', 'elType' => 'e-flexbox' ], 'not-an-element' ];

		// Act & Assert.
		$this->assertSame( [], Stored_Code_Effect_Interactions::collect_from_elements( $elements ) );
		$this->assertSame( [], Stored_Code_Effect_Interactions::collect_from_elements( null ) );
	}
}
