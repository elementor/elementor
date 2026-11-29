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

	private function state_item( $action, $key, $value = null, $trigger = 'click' ) {
		$state_action = [
			'action' => $this->str( $action ),
			'key' => $this->str( $key ),
		];

		if ( null !== $value ) {
			$state_action['value'] = $this->str( $value );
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
}
