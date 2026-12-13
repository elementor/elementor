<?php

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Props\Animation_Preset_Prop_Type;
use Elementor\Modules\Interactions\Validation;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validations
 */
class Test_Validation_Events extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();
		$this->grant_unfiltered_html_in_multisite();
	}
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

	public function test_sanitize__keeps_a_listener_whose_event_is_no_longer_fired() {
		// Arrange.
		$elements = [ $this->element( 'a', [] ), $this->element( 'b', [ $this->listener( '2' ) ] ) ];

		// Act.
		$result = $this->sanitize( $elements );

		// Assert.
		$this->assertCount( 1, $this->saved_items( $result[1] ) );
	}

	public function invalid_event_names(): array {
		return [
			'uppercase' => [ 'Menu-Open' ],
			'starts with a digit' => [ '1menu' ],
			'has a space' => [ 'menu open' ],
			'too long' => [ 'a' . str_repeat( 'b', 40 ) ],
			'trailing newline' => [ "menu-open\n" ],
			'trailing hyphen' => [ 'menu-' ],
			'doubled hyphen' => [ 'menu--open' ],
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

	public function test_sanitize__a_copy_of_an_emitter_keeps_the_event_of_the_emitter_it_was_copied_from() {
		// Arrange.
		$stored = [ 'open' => $this->emitter( 'open', 'menu-open' ), 'close' => $this->emitter( 'close', 'menu-close' ) ];
		$copy = $this->emitter( 'temp-1', 'menu-close' );

		// Act.
		$result = ( new Validation( $stored ) )->sanitize( [ 'elements' => [ $this->element( 'a', [ $copy ] ) ] ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertSame( 'menu-close', $saved[0]['value']['animation']['value']['fires_event']['value'] );
	}

	public function test_sanitize__restores_the_stored_event_of_a_listener_that_arrives_without_one() {
		// Arrange.
		$stored = $this->listener( '1', 'menu-open' );
		$incoming = $this->listener( '1' );
		unset( $incoming['value']['animation']['value']['event'] );

		// Act.
		$result = ( new Validation( [ '1' => $stored ] ) )->sanitize( [ 'elements' => [ $this->element( 'a', [ $incoming ] ) ] ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertSame( 'menu-open', $saved[0]['value']['animation']['value']['event']['value'] );
	}

	public function test_sanitize__restores_the_stored_event_of_a_listener_that_arrives_with_an_invalid_one() {
		// Arrange.
		$stored = $this->listener( '1', 'menu-open' );
		$incoming = $this->listener( '1', 'not a valid name' );

		// Act.
		$result = ( new Validation( [ '1' => $stored ] ) )->sanitize( [ 'elements' => [ $this->element( 'a', [ $incoming ] ) ] ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertSame( 'menu-open', $saved[0]['value']['animation']['value']['event']['value'] );
	}

	public function test_sanitize__a_copy_that_fires_nothing_does_not_take_the_event_of_a_stored_emitter() {
		// Arrange.
		$stored = [ 'open' => $this->emitter( 'open', 'menu-open' ) ];
		$copy = $this->code_item( 'temp-1', 'click', [] );

		// Act.
		$result = ( new Validation( $stored ) )->sanitize( [ 'elements' => [ $this->element( 'a', [ $copy ] ) ] ] );

		// Assert.
		$this->assertSame( [], $this->saved_items( $result['elements'][0] ) );
	}

	public function test_sanitize__keeps_a_copy_of_a_non_emitter_without_an_event() {
		// Arrange.
		$stored = [ 'plain' => $this->code_item( 'plain', 'click', [] ), 'open' => $this->emitter( 'open', 'menu-open' ) ];
		$copy = $this->code_item( 'temp-1', 'click', [] );

		// Act.
		$result = ( new Validation( $stored ) )->sanitize( [ 'elements' => [ $this->element( 'a', [ $copy ] ) ] ] );

		// Assert.
		$saved = $this->saved_items( $result['elements'][0] );
		$this->assertArrayNotHasKey( 'fires_event', $saved[0]['value']['animation']['value'] );
	}

	private function grant_unfiltered_html_in_multisite(): void {
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
	}
}
