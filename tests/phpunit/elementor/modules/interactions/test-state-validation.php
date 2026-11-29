<?php

use Elementor\Modules\Interactions\Validation;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_State_Validation extends TestCase {

	private function str( $value ) {
		return [ '$$type' => 'string', 'value' => $value ];
	}

	private function state_item( $action, $key, $value = null, $trigger = 'click', $extra = [] ) {
		$state_action = [
			'action' => $this->str( $action ),
			'key' => $this->str( $key ),
		];

		if ( null !== $value ) {
			$state_action['value'] = $this->str( $value );
		}

		foreach ( $extra as $name => $extra_value ) {
			$state_action[ $name ] = $this->str( $extra_value );
		}

		return [
			'$$type' => 'interaction-item',
			'value' => [
				'trigger' => $this->str( $trigger ),
				'state_action' => [ '$$type' => 'state-action', 'value' => $state_action ],
			],
		];
	}

	private function sanitize( array $items ) {
		$document = [ 'elements' => [ [
			'id' => 'abc',
			'interactions' => [ 'items' => $items, 'version' => 1 ],
		] ] ];

		$result = ( new Validation() )->sanitize( $document );
		$interactions = $result['elements'][0]['interactions'];

		return empty( $interactions ) ? [] : json_decode( $interactions, true )['items'];
	}

	public function test_sanitize__state_items_survive_without_animation() {
		// Arrange
		$items = [
			$this->state_item( 'declare', 'count', '0', 'load' ),
			$this->state_item( 'step', 'count', '1' ),
			$this->state_item( 'toggle', 'selected' ),
			$this->state_item( 'bind', 'count', null, 'load' ),
		];

		// Act
		$result = $this->sanitize( $items );

		// Assert
		$this->assertCount( 4, $result );
	}

	public function test_sanitize__invalid_state_items_are_dropped() {
		// Arrange
		$invalid_action = $this->state_item( 'explode', 'count', '1' );
		$missing_value = $this->state_item( 'step', 'count' );
		$bad_key = $this->state_item( 'set', 'bad key!', '1' );
		$bad_trigger = $this->state_item( 'set', 'count', '1', 'nope' );
		$valid = $this->state_item( 'set', 'count', '1' );

		// Act
		$result = $this->sanitize( [ $invalid_action, $missing_value, $bad_key, $bad_trigger, $valid ] );

		// Assert
		$this->assertCount( 1, $result );
		$this->assertSame( 'set', $result[0]['value']['state_action']['value']['action']['value'] );
	}

	public function test_sanitize__party_planner_actions_survive() {
		// Arrange
		$items = [
			$this->state_item( 'pick', 'picked', '50' ),
			$this->state_item( 'compute', 'total', 'picked*guests', 'load' ),
			$this->state_item( 'compare', 'over', 'total>budget', 'load', [ 'state' => 'e--expanded' ] ),
			$this->state_item( 'step', 'guests', '1', 'click', [ 'min' => '1', 'max' => '10' ] ),
			$this->state_item( 'reset', 'all', null ),
			$this->state_item( 'show_if', 'filter', 'all,design', 'load' ),
			$this->state_item( 'fill', 'open', 'a,b' ),
		];

		// Act
		$result = $this->sanitize( $items );

		// Assert
		$this->assertCount( 7, $result );
	}

	public function test_sanitize__invalid_optional_params_are_dropped() {
		// Arrange
		$non_numeric_min = $this->state_item( 'step', 'guests', '1', 'click', [ 'min' => 'abc' ] );
		$unknown_state = $this->state_item( 'compare', 'over', 'a>b', 'load', [ 'state' => 'e--bogus' ] );
		$pseudo_state = $this->state_item( 'compare', 'over', 'a>b', 'load', [ 'state' => 'hover' ] );
		$compute_without_value = $this->state_item( 'compute', 'total' );

		// Act
		$result = $this->sanitize( [ $non_numeric_min, $unknown_state, $pseudo_state, $compute_without_value ] );

		// Assert
		$this->assertSame( [], $result );
	}
}
