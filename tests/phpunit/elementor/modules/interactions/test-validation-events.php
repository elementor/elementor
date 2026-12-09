<?php

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Props\Animation_Preset_Prop_Type;
use Elementor\Modules\Interactions\Validation;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validations
 */
class Test_Validation_Events extends TestCase {
	use Interactions_Utils;

	private const EVENT = 'menu-open';

	private function string_prop( string $value ): array {
		return [ '$$type' => 'string', 'value' => $value ];
	}

	private function emitter( string $id, string $event = self::EVENT ): array {
		return $this->code_item( $id, 'click', [ 'fires_event' => $this->string_prop( $event ) ] );
	}

	private function listener( string $id, string $event = self::EVENT, array $animation = [] ): array {
		return $this->code_item( $id, 'event', array_merge( [ 'event' => $this->string_prop( $event ) ], $animation ) );
	}

	private function code_item( string $id, string $trigger, array $animation_overrides ): array {
		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['timing_config']['value']['delay'] = [ '$$type' => 'number', 'value' => 0 ];
		unset( $animation['value']['config'], $animation['value']['timing_config']['delay'] );
		$animation['value'] = array_merge( $animation['value'], [ 'code_effect' => $this->create_code_effect() ], $animation_overrides );

		return $this->create_interaction_item( $id, [
			'trigger' => $this->create_trigger( $trigger ),
			'animation' => $animation,
		] );
	}

	private function element( string $id, array $items, array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'settings' => [],
			'interactions' => empty( $items ) ? [] : $this->create_interactions_list( $items ),
			'elements' => $children,
		];
	}

	private function sanitize( array $elements, array $stored = [] ): array {
		return Code_Effect_Authoring::run( fn() => ( new Validation( $stored ) )->sanitize( [ 'elements' => $elements ] ) )['elements'];
	}

	private function saved_items( array $element ): array {
		return empty( $element['interactions'] ) ? [] : json_decode( $element['interactions'], true )['items'];
	}

	public function test_animation_preset_shape__includes_both_event_props() {
		// Act.
		$shape = Animation_Preset_Prop_Type::make()->get_shape();

		// Assert.
		$this->assertArrayHasKey( 'fires_event', $shape );
		$this->assertArrayHasKey( 'event', $shape );
	}

	public function test_sanitize__keeps_an_emitter_and_a_listener_in_the_same_document() {
		// Arrange.
		$elements = [ $this->element( 'a', [ $this->emitter( '1' ) ], [ $this->element( 'b', [ $this->listener( '2' ) ] ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertCount( 1, $this->saved_items( $result[0] ) );
		$this->assertCount( 1, $this->saved_items( $result[0]['elements'][0] ) );
	}

	public function test_sanitize__removes_a_listener_whose_event_is_not_fired() {
		// Arrange.
		$elements = [ $this->element( 'a', [ $this->listener( '1', 'other-event' ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result[0] ) );
	}

	public function test_sanitize__removes_listeners_after_the_only_emitter_is_deleted() {
		// Arrange.
		$elements = [ $this->element( 'a', [] ), $this->element( 'b', [ $this->listener( '2' ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result[1] ) );
	}

	public function test_sanitize__removes_a_chain_of_dependent_listeners() {
		// Arrange.
		$relay = $this->listener( '2', 'first', [ 'fires_event' => $this->string_prop( 'second' ) ] );
		$elements = [ $this->element( 'a', [ $relay ] ), $this->element( 'b', [ $this->listener( '3', 'second' ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result[0] ) );
		$this->assertSame( [], $this->saved_items( $result[1] ) );
	}

	public function test_sanitize__keeps_other_items_on_an_element_when_a_listener_is_removed() {
		// Arrange.
		$elements = [ $this->element( 'a', [ $this->emitter( '1', 'other-event' ), $this->listener( '2' ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$items = $this->saved_items( $result[0] );
		$this->assertCount( 1, $items );
		$this->assertSame( '1', $items[0]['value']['interaction_id']['value'] );
	}

	public function invalid_event_names(): array {
		return [
			'uppercase' => [ 'Menu-Open' ],
			'starts with a digit' => [ '1menu' ],
			'has a space' => [ 'menu open' ],
			'too long' => [ 'a' . str_repeat( 'b', 40 ) ],
		];
	}

	/**
	 * @dataProvider invalid_event_names
	 */
	public function test_sanitize__removes_an_emitter_with_an_invalid_event_name( string $name ) {
		// Arrange.
		$elements = [ $this->element( 'a', [ $this->emitter( '1', $name ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result[0] ) );
	}

	public function test_sanitize__removes_an_emitter_with_a_non_code_effect() {
		// Arrange.
		$item = $this->create_interaction_item( '1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => array_replace_recursive( $this->create_animation(), [ 'value' => [ 'fires_event' => $this->string_prop( self::EVENT ) ] ] ),
		] );

		// Act.
		$result = $this->sanitize( [ $this->element( 'a', [ $item ] ) ] );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result[0] ) );
	}

	public function test_sanitize__removes_an_event_listener_trigger_without_an_event_name() {
		// Arrange.
		$item = $this->code_item( '1', 'event', [] );

		// Act.
		$result = $this->sanitize( [ $this->element( 'a', [ $this->emitter( '2' ), $item ] ) ] );

		// Assert.
		$this->assertCount( 1, $this->saved_items( $result[0] ) );
	}

	public function test_sanitize__removes_an_event_name_on_a_non_event_trigger() {
		// Arrange.
		$item = $this->code_item( '1', 'load', [ 'event' => $this->string_prop( self::EVENT ) ] );

		// Act.
		$result = $this->sanitize( [ $this->element( 'a', [ $this->emitter( '2' ), $item ] ) ] );

		// Assert.
		$this->assertCount( 1, $this->saved_items( $result[0] ) );
	}

	public function test_sanitize__restores_the_stored_fires_event_when_not_authoring() {
		// Arrange.
		$stored = $this->emitter( '1' );
		$incoming = $this->emitter( '1', 'tampered' );
		$validation = new Validation( [ '1' => $stored ] );

		// Act.
		$result = $validation->sanitize( [ 'elements' => [ $this->element( 'a', [ $incoming ] ) ] ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertSame( self::EVENT, $saved[0]['value']['animation']['value']['fires_event']['value'] );
	}

	public function test_sanitize__lets_a_user_change_the_listened_event_when_not_authoring() {
		// Arrange.
		$stored_emitter = $this->emitter( '1', 'first' );
		$second_emitter = $this->emitter( '2', 'second' );
		$stored_listener = $this->listener( '3', 'first' );
		$edited_listener = $this->listener( '3', 'second' );
		$validation = new Validation( [ '1' => $stored_emitter, '2' => $second_emitter, '3' => $stored_listener ] );
		$elements = [ $this->element( 'a', [ $stored_emitter, $second_emitter, $edited_listener ] ) ];

		// Act.
		$result = $validation->sanitize( [ 'elements' => $elements ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertSame( 'second', $saved[2]['value']['animation']['value']['event']['value'] );
	}

	public function test_sanitize__tolerates_non_array_elements() {
		// Arrange.
		$validation = new Validation();
		$data = [ 'elements' => [ 'unexpected', [ 'id' => 'a', 'elements' => [ 'unexpected' ] ] ] ];

		// Act.
		$result = $validation->sanitize( $data );

		// Assert.
		$this->assertCount( 2, $result['elements'] );
	}
}
