<?php

use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Validators\Trigger_Value;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validators
 */
class Test_Trigger_Value extends TestCase {
	use Interactions_Utils;

	private function interaction_value( string $trigger, string $effect ): array {
		return [
			'trigger' => $this->create_trigger( $trigger ),
			'animation' => $this->create_animation( [ 'effect' => $effect ] ),
		];
	}

	public function code_effect_only_triggers(): array {
		return array_map( fn( $trigger ) => [ $trigger ], Presets::CODE_EFFECT_ONLY_TRIGGERS );
	}

	public function offered_triggers(): array {
		return array_map( fn( $trigger ) => [ $trigger ], Presets::triggers_options() );
	}

	/**
	 * @dataProvider code_effect_only_triggers
	 */
	public function test_is_valid__accepts_a_code_effect_only_trigger( string $trigger ) {
		// Act.
		$result = Trigger_Value::is_valid( $this->create_trigger( $trigger ) );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_is_valid__rejects_an_unknown_trigger() {
		// Act.
		$result = Trigger_Value::is_valid( $this->create_trigger( 'unknown' ) );

		// Assert.
		$this->assertFalse( $result );
	}

	/**
	 * @dataProvider code_effect_only_triggers
	 */
	public function test_is_valid_for_effect__rejects_a_code_effect_only_trigger_with_a_non_code_effect( string $trigger ) {
		// Act.
		$result = Trigger_Value::is_valid_for_effect( $this->interaction_value( $trigger, 'fade' ) );

		// Assert.
		$this->assertFalse( $result );
	}

	/**
	 * @dataProvider code_effect_only_triggers
	 */
	public function test_is_valid_for_effect__accepts_a_code_effect_only_trigger_with_a_code_effect( string $trigger ) {
		// Act.
		$result = Trigger_Value::is_valid_for_effect( $this->interaction_value( $trigger, 'code' ) );

		// Assert.
		$this->assertTrue( $result );
	}

	/**
	 * @dataProvider offered_triggers
	 */
	public function test_is_valid_for_effect__accepts_an_offered_trigger_with_any_effect( string $trigger ) {
		// Act.
		$result = Trigger_Value::is_valid_for_effect( $this->interaction_value( $trigger, 'fade' ) );

		// Assert.
		$this->assertTrue( $result );
	}
}
