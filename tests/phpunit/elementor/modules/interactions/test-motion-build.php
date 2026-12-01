<?php

use Elementor\Modules\Interactions\Module;
use Elementor\Modules\Interactions\Motion_Build;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Motion_Build
 */
class Test_Motion_Build extends TestCase {

	protected function tearDown(): void {
		Motion_Build::select_build( Motion_Build::PRESETS );
		remove_filter( 'script_loader_src', [ Motion_Build::class, 'filter_script_src' ] );
		wp_deregister_script( Module::HANDLE_MOTION_JS );
		wp_dequeue_script( Module::HANDLE_MOTION_JS );
		wp_dequeue_script( Module::HANDLE_SHARED_UTILS );
		wp_dequeue_script( Module::HANDLE_EDITOR );

		parent::tearDown();
	}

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

	private function footer_payload( array $element_interactions ) {
		$payload = [];

		foreach ( $element_interactions as $element_id => $interactions ) {
			$payload[] = [
				'elementId' => $element_id,
				'dataId' => $element_id,
				'interactions' => $interactions,
			];
		}

		return $payload;
	}

	public function test_for_interactions__detects_code_effects_in_the_footer_payload_shape() {
		// Arrange
		$payload = $this->footer_payload( $this->element_interactions(
			$this->interaction_item( 'click', [ 'code_effect' => [ '$$type' => 'code-effect', 'value' => [] ] ] )
		) );

		// Act
		$build = Motion_Build::for_interactions( $payload );

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS, $build );
	}

	public function test_for_interactions__detects_drag_in_the_footer_payload_shape() {
		// Arrange
		$payload = $this->footer_payload( $this->element_interactions( $this->interaction_item( 'drag' ) ) );

		// Act
		$build = Motion_Build::for_interactions( $payload );

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS_DRAG, $build );
	}

	public function test_for_interactions__returns_presets_for_preset_only_footer_payload() {
		// Arrange
		$payload = $this->footer_payload( $this->element_interactions( $this->interaction_item( 'scrollIn' ) ) );

		// Act
		$build = Motion_Build::for_interactions( $payload );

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

	public function test_select_build__points_motion_js_to_the_selected_build() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::select_build( Motion_Build::CODE_EFFECTS_DRAG );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
		$this->assertStringContainsString( 'ver=' . ELEMENTOR_VERSION, $src );
	}

	public function test_select_build__keeps_the_src_of_other_handles() {
		// Arrange
		Motion_Build::select_build( Motion_Build::CODE_EFFECTS );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/other.js', 'other-handle' );

		// Assert
		$this->assertSame( 'https://example.test/other.js', $src );
	}

	public function test_select_build__keeps_the_src_when_presets_are_selected() {
		// Arrange
		Motion_Build::select_build( Motion_Build::PRESETS );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertSame( 'https://example.test/presets.js', $src );
	}

	public function test_select_build__keeps_inline_scripts_attached_to_motion_js() {
		// Arrange
		Motion_Build::register_script();
		wp_add_inline_script( Module::HANDLE_MOTION_JS, 'window.motionExtra = true;', 'before' );

		// Act
		Motion_Build::select_build( Motion_Build::CODE_EFFECTS );

		// Assert
		$this->assertContains(
			'window.motionExtra = true;',
			wp_scripts()->get_data( Module::HANDLE_MOTION_JS, 'before' )
		);
	}

	public function test_select_build__is_not_reset_by_registering_the_script_again() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::select_build( Motion_Build::CODE_EFFECTS );

		// Act
		Motion_Build::register_script();
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS, $src );
	}

	public function test_enqueue_preview_scripts__selects_the_full_build_for_the_editor_preview() {
		// Arrange
		Motion_Build::register_script();

		// Act
		Module::instance()->enqueue_preview_scripts();
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
	}
}
