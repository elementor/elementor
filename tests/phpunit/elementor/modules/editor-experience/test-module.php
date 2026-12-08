<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\EditorExperience;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Core\Upgrade\Manager as Upgrade_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\EditorExperience\Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Module extends Elementor_Test_Base {

	private array $original_states = [];

	private string $original_default;

	public function setUp(): void {
		parent::setUp();

		remove_all_filters( 'elementor/editor/v2/packages' );

		// The module instance created on bootstrap already listens to this; drop it so each test checks its own instance.
		remove_all_actions( 'elementor/experiments/feature-state-change/' . AtomicWidgetsModule::EXPERIMENT_NAME );

		$this->original_states = array_column( Plugin::$instance->experiments->get_features(), 'state', 'name' );
		$this->original_default = Plugin::$instance->experiments->get_features( Module::EXPERIMENT_NAME )['default'];
	}

	public function tearDown(): void {
		remove_all_actions( 'elementor/experiments/feature-state-change/' . AtomicWidgetsModule::EXPERIMENT_NAME );

		$experiments = Plugin::$instance->experiments;

		$experiments->set_feature_default_state( Module::EXPERIMENT_NAME, $this->original_default );

		foreach ( $this->original_states as $name => $state ) {
			if ( $experiments->get_features( $name )['state'] !== $state ) {
				$experiments->set_feature_state( $name, $state );
			}
		}

		parent::tearDown();
	}

	public function test_get_name() {
		// Act.
		$module = new Module();

		// Assert.
		$this->assertSame( 'editor-experience', $module->get_name() );
	}

	public function test_get_experimental_data__returns_stable_experiment_inactive_for_existing_sites() {
		// Act.
		$data = Module::get_experimental_data();

		// Assert.
		$this->assertSame( 'e_editor_experience', Module::EXPERIMENT_NAME );
		$this->assertSame( Module::EXPERIMENT_NAME, $data['name'] );
		$this->assertSame( 'Editor Experience', $data['title'] );
		$this->assertSame(
			'A streamlined editing experience with a dedicated navigation sidebar, an Atomic elements panel, and a My Widgets area, making it easier to navigate the Editor, find the right elements, and access your custom widgets.',
			$data['description']
		);
		$this->assertSame( Experiments_Manager::STATE_INACTIVE, $data['default'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_STABLE, $data['release_status'] );
		$this->assertSame( [
			'default_active' => true,
			'minimum_installation_version' => '4.5.0',
		], $data['new_site'] );
		$this->assertArrayNotHasKey( 'dependencies', $data );
	}

	public function test_get_experimental_data__is_hidden_when_atomic_elements_is_inactive() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		// Act.
		$data = Module::get_experimental_data();

		// Assert.
		$this->assertTrue( $data['hidden'] );
	}

	public function test_get_experimental_data__is_visible_when_atomic_elements_is_active() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act.
		$data = Module::get_experimental_data();

		// Assert.
		$this->assertFalse( $data['hidden'] );
	}

	public function new_site_data_provider(): array {
		return [
			'installed on 4.5.0' => [ [ '4.5.0' => 1 ], true ],
			'installed on a 4.5.0 beta' => [ [ '4.5.0-beta1' => 1 ], true ],
			'installed on a later version' => [ [ '4.6.0' => 1 ], true ],
			'installed on 4.4.0' => [ [ '4.4.0' => 1 ], false ],
			'upgraded from 4.4.0 to 4.5.0' => [ [ '4.4.0' => 1, '4.5.0' => 2 ], false ],
		];
	}

	/**
	 * @dataProvider new_site_data_provider
	 */
	public function test_experiment__is_active_by_default_only_for_sites_installed_on_4_5_or_later( array $installs_history, bool $expected ) {
		// Arrange.
		update_option( Upgrade_Manager::get_install_history_meta(), $installs_history );
		delete_option( Experiments_Manager::OPTION_PREFIX . Module::EXPERIMENT_NAME );

		$experiments = new Experiments_Manager();

		// Act.
		// The returned data is resolved before the test bootstrap forces every experiment to default active.
		$data = $experiments->add_feature( Module::get_experimental_data() );

		// Assert.
		$this->assertSame(
			$expected ? Experiments_Manager::STATE_ACTIVE : Experiments_Manager::STATE_INACTIVE,
			$data['default']
		);
	}

	public function test_is_active__false_when_atomic_elements_is_inactive() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act & Assert.
		$this->assertFalse( Module::is_active() );
	}

	public function test_is_active__false_when_experiment_is_inactive() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		// Act & Assert.
		$this->assertFalse( Module::is_active() );
	}

	public function test_is_active__true_when_experiment_and_atomic_elements_are_active() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act & Assert.
		$this->assertTrue( Module::is_active() );
	}

	public function test_packages_filter__adds_atomic_elements_panel_when_active() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		new Module();

		// Act.
		$packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertContains( 'editor-atomic-elements-panel', $packages );
	}

	public function test_packages_filter__does_not_add_atomic_elements_panel_when_atomic_elements_is_inactive() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		new Module();

		// Act.
		$packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertNotContains( 'editor-atomic-elements-panel', $packages );
	}

	public function test_packages_filter__does_not_add_atomic_elements_panel_when_experiment_is_inactive() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		new Module();

		// Act.
		$packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertNotContains( 'editor-atomic-elements-panel', $packages );
	}

	public function test_turning_atomic_elements_off__turns_the_experiment_off() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		new Module();

		// Act.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		// Assert.
		$this->assertFalse( Plugin::$instance->experiments->is_feature_active( Module::EXPERIMENT_NAME ) );
		$this->assertSame(
			Experiments_Manager::STATE_INACTIVE,
			get_option( Experiments_Manager::OPTION_PREFIX . Module::EXPERIMENT_NAME )
		);
	}

	public function test_turning_atomic_elements_back_on__keeps_the_experiment_off() {
		// Arrange.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		new Module();

		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );

		// Act.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Assert.
		$this->assertTrue( Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME ) );
		$this->assertFalse( Plugin::$instance->experiments->is_feature_active( Module::EXPERIMENT_NAME ) );
	}

	public function test_turning_atomic_elements_off__keeps_the_experiment_off_even_when_it_defaults_to_active() {
		// Arrange.
		$experiments = Plugin::$instance->experiments;

		$experiments->set_feature_default_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		$this->set_state( Module::EXPERIMENT_NAME, Experiments_Manager::STATE_DEFAULT );

		new Module();

		// Act.
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		$this->set_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Assert.
		$this->assertFalse( $experiments->is_feature_active( Module::EXPERIMENT_NAME ) );
	}

	private function set_state( string $feature_name, string $state ): void {
		Plugin::$instance->experiments->set_feature_state( $feature_name, $state );
	}
}
