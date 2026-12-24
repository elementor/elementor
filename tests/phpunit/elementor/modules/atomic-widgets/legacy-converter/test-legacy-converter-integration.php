<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter_Integration;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Legacy_Converter_Integration extends Elementor_Test_Base {
	private Legacy_Converter_Integration $integration;

	public function set_up() {
		parent::set_up();

		$this->integration = new Legacy_Converter_Integration();
		$this->set_experiment( Experiments_Manager::STATE_ACTIVE );
	}

	public function tear_down() {
		$this->set_experiment( Experiments_Manager::STATE_DEFAULT );
		delete_option( Plugin::$instance->experiments->get_feature_option_key( Legacy_Converter_Integration::EXPERIMENT_NAME ) );

		parent::tear_down();
	}

	/**
	 * `set_feature_state()` saves the option and updates the manager's cached state outside wp-admin too; a bare
	 * `update_option()` does not, because the option hooks are only added in the admin.
	 */
	private function set_experiment( string $state ): void {
		Plugin::$instance->experiments->set_feature_state( Legacy_Converter_Integration::EXPERIMENT_NAME, $state );
	}

	private function template_data(): array {
		return [
			'content' => [
				[
					'id' => 'h1',
					'elType' => 'widget',
					'widgetType' => 'heading',
					'settings' => [ 'title' => 'Hello' ],
					'elements' => [],
				],
			],
			'page_settings' => [],
		];
	}

	public function test_experiment__is_registered_as_a_hidden_dev_experiment() {
		// Act.
		$feature = Plugin::$instance->experiments->get_features( Legacy_Converter_Integration::EXPERIMENT_NAME );

		// Assert. (The default state is not asserted: the test bootstrap turns every experiment on.)
		$this->assertTrue( $feature['hidden'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_DEV, $feature['release_status'] );
	}

	public function test_convert_template_data__converts_an_editor_insert() {
		// Act.
		$data = $this->integration->convert_template_data( $this->template_data(), [ 'edit_mode' => 'true' ] );

		// Assert.
		$this->assertSame( 'e-heading', $data['content'][0]['widgetType'] );
		$this->assertSame( [ 'content', 'page_settings' ], array_keys( $data ) );
	}

	public function test_convert_template_data__leaves_the_template_when_the_experiment_is_off() {
		// Arrange.
		$this->set_experiment( Experiments_Manager::STATE_INACTIVE );

		// Act.
		$data = $this->integration->convert_template_data( $this->template_data(), [ 'edit_mode' => true ] );

		// Assert.
		$this->assertSame( $this->template_data(), $data );
	}

	public function test_convert_template_data__leaves_the_template_outside_the_editor() {
		// Act.
		$data = $this->integration->convert_template_data( $this->template_data(), [] );

		// Assert.
		$this->assertSame( $this->template_data(), $data );
	}

	public function test_convert_template_data__leaves_a_template_with_nothing_to_convert() {
		// Arrange.
		$template = [
			'content' => [
				[
					'id' => 'x1',
					'elType' => 'widget',
					'widgetType' => 'star-rating',
					'settings' => [],
					'elements' => [],
				],
			],
		];

		// Act.
		$data = $this->integration->convert_template_data( $template, [ 'edit_mode' => true ] );

		// Assert.
		$this->assertSame( $template, $data );
	}

	public function test_convert_template_data__returns_the_original_when_conversion_fails() {
		// Arrange.
		add_filter( 'elementor/atomic-widgets/legacy-converter/mappers', fn() => [ 'not a mapper' ] );

		// Act.
		$data = $this->integration->convert_template_data( $this->template_data(), [ 'edit_mode' => true ] );

		// Assert.
		$this->assertSame( $this->template_data(), $data );
	}
}
