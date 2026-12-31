<?php

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\Interactions\Module;
use Elementor\Plugin;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Code_Interactions_Experiment
 */
class Test_Code_Interactions_Experiment extends TestCase {

	private string $original_atomic_default;

	protected function setUp(): void {
		parent::setUp();

		$this->original_atomic_default = Plugin::$instance->experiments->get_features( AtomicWidgetsModule::EXPERIMENT_NAME )['default'];

		Plugin::$instance->experiments->add_feature( Module::get_code_interactions_experiment_data() );
	}

	protected function tearDown(): void {
		remove_filter( Module::CODE_INTERACTIONS_AVAILABLE_FILTER, '__return_false' );

		Plugin::$instance->experiments->set_feature_default_state(
			Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);

		Plugin::$instance->experiments->set_feature_default_state(
			AtomicWidgetsModule::EXPERIMENT_NAME,
			$this->original_atomic_default
		);

		parent::tearDown();
	}

	public function test_get_code_interactions_experiment_data__is_hidden_and_inactive_by_default() {
		// Act
		$data = Module::get_code_interactions_experiment_data();

		// Assert
		$this->assertSame( 'e_code_interactions', $data['name'] );
		$this->assertTrue( $data['hidden'] );
		$this->assertSame( Experiments_Manager::STATE_INACTIVE, $data['default'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_DEV, $data['release_status'] );
	}

	public function test_get_code_interactions_experiment_data__declares_no_dependencies_on_hidden_experiments() {
		// Act
		$data = Module::get_code_interactions_experiment_data();

		// Assert
		$this->assertArrayNotHasKey( 'dependencies', $data );
	}

	public function test_is_code_interactions_active__is_false_by_default() {
		// Act & Assert
		$this->assertFalse( Module::is_code_interactions_active() );
	}

	public function test_is_code_interactions_active__is_true_when_both_experiments_are_activated() {
		// Arrange
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act & Assert
		$this->assertTrue( Module::is_code_interactions_active() );
	}

	public function test_is_code_interactions_active__is_false_when_turned_off_by_the_availability_filter() {
		// Arrange
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		add_filter( Module::CODE_INTERACTIONS_AVAILABLE_FILTER, '__return_false' );

		// Act & Assert
		$this->assertFalse( Module::is_code_interactions_active() );
	}

	public function test_is_code_interactions_active__is_false_when_atomic_elements_is_inactive() {
		// Arrange
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );

		// Act & Assert
		$this->assertFalse( Module::is_code_interactions_active() );
	}
}
