<?php

use Elementor\Modules\Interactions\Motion_Build;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Motion_Build
 */
class Test_Motion_Build extends TestCase {

	private function interaction_item( $trigger, array $animation_value = [] ) {
		return [
			'$$type' => 'interaction-item',
			'value' => [
				'trigger' => [
					'$$type' => 'string',
					'value' => $trigger,
				],
				'animation' => [
					'$$type' => 'animation-preset-props',
					'value' => $animation_value,
				],
			],
		];
	}

	private function element_interactions( array ...$items ) {
		return [
			'element-1' => [
				'version' => 1,
				'items' => $items,
			],
		];
	}

	public function test_for_interactions__returns_presets_for_preset_only_pages() {
		// Arrange
		$interactions = $this->element_interactions(
			$this->interaction_item( 'load' ),
			$this->interaction_item( 'scrollIn' )
		);

		// Act
		$build = Motion_Build::for_interactions( $interactions );

		// Assert
		$this->assertSame( Motion_Build::PRESETS, $build );
	}

	public function test_for_interactions__returns_presets_for_empty_interactions() {
		// Act & Assert
		$this->assertSame( Motion_Build::PRESETS, Motion_Build::for_interactions( [] ) );
	}

	public function test_for_interactions__returns_code_effects_build_when_a_code_effect_exists() {
		// Arrange
		$interactions = $this->element_interactions(
			$this->interaction_item( 'click', [
				'code_effect' => [
					'$$type' => 'code-effect',
					'value' => [],
				],
			] )
		);

		// Act
		$build = Motion_Build::for_interactions( $interactions );

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS, $build );
	}

	public function test_for_interactions__returns_drag_build_when_a_drag_trigger_exists() {
		// Arrange
		$interactions = $this->element_interactions(
			$this->interaction_item( 'load' ),
			$this->interaction_item( 'drag', [
				'code_effect' => [
					'$$type' => 'code-effect',
					'value' => [],
				],
			] )
		);

		// Act
		$build = Motion_Build::for_interactions( $interactions );

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS_DRAG, $build );
	}

	public function test_for_interactions__prefers_drag_build_over_code_effects_across_elements() {
		// Arrange
		$interactions = [
			'element-1' => [ 'items' => [ $this->interaction_item( 'click', [ 'code_effect' => [] ] ) ] ],
			'element-2' => [ 'items' => [ $this->interaction_item( 'drag' ) ] ],
		];

		// Act
		$build = Motion_Build::for_interactions( $interactions );

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS_DRAG, $build );
	}
}
