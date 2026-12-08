<?php

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\Interactions\Interactions_Collector;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use Elementor\Modules\Interactions\Module;
use Elementor\Modules\Interactions\Motion_Build;
use Elementor\Plugin;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Motion_Build
 */
class Test_Motion_Build extends TestCase {

	private string $original_atomic_default;

	protected function setUp(): void {
		parent::setUp();

		$this->original_atomic_default = Plugin::$instance->experiments->get_features( AtomicWidgetsModule::EXPERIMENT_NAME )['default'];

		Plugin::$instance->experiments->add_feature( Module::get_code_interactions_experiment_data() );
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_ACTIVE );
	}

	private function set_code_interactions_experiment( $state ) {
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, $state );
	}

	protected function tearDown(): void {
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, $this->original_atomic_default );
		Motion_Build::reset();
		remove_filter( 'script_loader_src', [ Motion_Build::class, 'filter_script_src' ] );
		wp_deregister_script( Module::HANDLE_MOTION_JS );
		wp_dequeue_script( Module::HANDLE_MOTION_JS );
		wp_dequeue_script( Module::HANDLE_SHARED_UTILS );
		wp_dequeue_script( Module::HANDLE_EDITOR );
		wp_dequeue_script( Module::HANDLE_FRONTEND );
		Interactions_Collector::instance()->reset();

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

	private function print_footer_with_preset_only_interactions() {
		Interactions_Collector::instance()->register(
			'element-1',
			[
				'version' => 1,
				'items' => [ $this->interaction_item( 'load' ) ],
			]
		);

		ob_start();
		( new Interactions_Frontend_Handler() )->print_interactions_data();
		ob_end_clean();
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

	public function test_for_interactions__returns_presets_when_the_code_interactions_experiment_is_inactive() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );
		$interactions = $this->element_interactions(
			$this->interaction_item( 'drag', [ 'code_effect' => [ '$$type' => 'code-effect', 'value' => [] ] ] )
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

	public function test_for_preview__returns_the_full_build_when_the_code_interactions_experiment_is_active() {
		// Act
		$build = Motion_Build::for_preview();

		// Assert
		$this->assertSame( Motion_Build::CODE_EFFECTS_DRAG, $build );
	}

	public function test_for_preview__returns_presets_when_the_code_interactions_experiment_is_inactive() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );

		// Act
		$build = Motion_Build::for_preview();

		// Assert
		$this->assertSame( Motion_Build::PRESETS, $build );
	}

	public function test_require_build__points_motion_js_to_the_selected_build() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS_DRAG );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
		$this->assertStringContainsString( 'ver=' . ELEMENTOR_VERSION, $src );
	}

	public function test_require_build__keeps_the_src_of_other_handles() {
		// Arrange
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/other.js', 'other-handle' );

		// Assert
		$this->assertSame( 'https://example.test/other.js', $src );
	}

	public function test_require_build__keeps_the_src_when_presets_are_selected() {
		// Arrange
		Motion_Build::require_build( Motion_Build::PRESETS );

		// Act
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertSame( 'https://example.test/presets.js', $src );
	}

	public function test_require_build__keeps_inline_scripts_attached_to_motion_js() {
		// Arrange
		Motion_Build::register_script();
		wp_add_inline_script( Module::HANDLE_MOTION_JS, 'window.motionExtra = true;', 'before' );

		// Act
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS );

		// Assert
		$this->assertContains(
			'window.motionExtra = true;',
			wp_scripts()->get_data( Module::HANDLE_MOTION_JS, 'before' )
		);
	}

	public function test_require_build__is_not_reset_by_registering_the_script_again() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS );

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

	public function test_print_interactions_data__keeps_the_full_build_in_the_editor_preview_for_preset_only_pages() {
		// Arrange
		Motion_Build::register_script();
		Module::instance()->enqueue_preview_scripts();

		// Act
		$this->print_footer_with_preset_only_interactions();
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
	}

	public function test_enqueue_preview_scripts__keeps_the_presets_build_when_the_experiment_is_inactive() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );
		Motion_Build::register_script();

		// Act
		Module::instance()->enqueue_preview_scripts();
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertSame( 'https://example.test/presets.js', $src );
	}

	public function test_print_interactions_data__keeps_the_presets_build_when_no_higher_build_was_required() {
		// Arrange
		Motion_Build::register_script();

		// Act
		$this->print_footer_with_preset_only_interactions();
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertSame( 'https://example.test/presets.js', $src );
	}

	public function test_require_build__never_lowers_an_already_required_build() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS_DRAG );

		// Act
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS );
		Motion_Build::require_build( Motion_Build::PRESETS );
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
	}

	public function test_require_build__raises_to_the_highest_requirement() {
		// Arrange
		Motion_Build::register_script();
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS );

		// Act
		Motion_Build::require_build( Motion_Build::CODE_EFFECTS_DRAG );
		$src = apply_filters( 'script_loader_src', 'https://example.test/presets.js', Module::HANDLE_MOTION_JS );

		// Assert
		$this->assertStringContainsString( Motion_Build::CODE_EFFECTS_DRAG, $src );
	}
}
