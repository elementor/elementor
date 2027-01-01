<?php

namespace Elementor\Testing\Modules\WidgetsLibrary;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\EditorExperience\Module as Editor_Experience_Module;
use Elementor\Modules\WidgetsLibrary\Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Module extends Elementor_Test_Base {
	private string $editor_experience_default_state;

	public function setUp(): void {
		parent::setUp();

		$this->editor_experience_default_state = Plugin::$instance->experiments->get_features( Editor_Experience_Module::EXPERIMENT_NAME )['default'];
	}

	public function tearDown(): void {
		$this->set_default_state( Editor_Experience_Module::EXPERIMENT_NAME, $this->editor_experience_default_state );
		$this->set_default_state( Atomic_Widgets_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_default_state( Composite_Widgets_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		parent::tearDown();
	}

	public function test_experiment__is_hidden_and_off_by_default() {
		// Act.
		$data = Module::get_experimental_data();

		// Assert.
		$this->assertSame( 'e_widgets_library', $data['name'] );
		$this->assertTrue( $data['hidden'] );
		$this->assertSame( Experiments_Manager::STATE_INACTIVE, $data['default'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_DEV, $data['release_status'] );
		$this->assertArrayNotHasKey( 'new_site', $data );
	}

	public function test_modules_manager__loads_the_module_when_the_experiment_is_active() {
		// Act.
		$module = Plugin::$instance->modules_manager->get_modules( Module::MODULE_NAME );

		// Assert.
		$this->assertInstanceOf( Module::class, $module );
	}

	public function test_editor_packages__include_the_library_ui() {
		// Act.
		$packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertContains( 'editor-widgets-library', $packages );
	}

	public function test_classic_panel__has_a_library_button_when_editor_experience_is_off() {
		// Arrange.
		$this->set_default_state( Editor_Experience_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		// Act.
		$html = $this->render_classic_panel_action();

		// Assert.
		$this->assertStringContainsString( 'data-widgets-library-open', $html );
	}

	public function test_classic_panel__has_no_library_button_when_editor_experience_is_on() {
		// Arrange.
		$this->set_default_state( Editor_Experience_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act.
		$html = $this->render_classic_panel_action();

		// Assert.
		$this->assertStringNotContainsString( 'data-widgets-library-open', $html );
	}

	public function test_is_active__when_composite_widgets_are_available() {
		// Assert.
		$this->assertTrue( Module::is_active() );
	}

	/**
	 * @dataProvider required_experiment_provider
	 */
	public function test_is_active__is_false_without_a_required_experiment( string $experiment_name ) {
		// Arrange.
		$this->set_default_state( $experiment_name, Experiments_Manager::STATE_INACTIVE );

		// Act.
		$is_active = Module::is_active();

		// Assert.
		$this->assertFalse( $is_active );
	}

	public function required_experiment_provider(): array {
		return [
			'composite widgets' => [ Composite_Widgets_Module::EXPERIMENT_NAME ],
			'atomic widgets' => [ Atomic_Widgets_Module::EXPERIMENT_NAME ],
		];
	}

	private function render_classic_panel_action(): string {
		ob_start();
		do_action( 'elementor/editor/templates/panel/elements/categories/before' );

		return ob_get_clean();
	}

	private function set_default_state( string $experiment_name, string $state ): void {
		Plugin::$instance->experiments->set_feature_default_state( $experiment_name, $state );
	}
}
