<?php

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Interactions\Interactions_Collector;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use Elementor\Modules\Interactions\Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Json_Handling
 */
class Test_Json_Handling extends Elementor_Test_Base {
	public function tearDown(): void {
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		Interactions_Collector::instance()->reset();

		parent::tearDown();
	}

	public function states(): array {
		return [
			'experiment on' => [ Experiments_Manager::STATE_ACTIVE ],
			'experiment off' => [ Experiments_Manager::STATE_INACTIVE ],
		];
	}

	/**
	 * @dataProvider states
	 */
	public function test_cache__keeps_backslashes_after_write_and_read( string $state ) {
		// Arrange.
		$this->set_state( $state );
		$post_id = $this->factory()->create_and_get_default_post()->ID;
		$value = 'a\\b\\\\c';
		$data = [ 'elements' => [ [ 'id' => 'el1', 'interactions' => [ 'items' => [ [ 'value' => $value ] ] ] ] ] ];

		// Act.
		$postmeta = new Interactions_Postmeta();
		$postmeta->process_content( $post_id, $data );
		$loaded = $postmeta->load_content( $post_id );

		// Assert.
		$this->assertSame( $value, $loaded['el1']['items'][0]['value'] );
	}

	/**
	 * @dataProvider states
	 */
	public function test_frontend_output__escapes_script_closing_sequence( string $state ) {
		// Arrange.
		$this->set_state( $state );
		Interactions_Collector::instance()->register( 'el1', '</script><b>&' );

		// Act.
		ob_start();
		( new Interactions_Frontend_Handler() )->print_interactions_data();
		$output = ob_get_clean();

		// Assert.
		$this->assertSame( 1, substr_count( $output, '</script>' ) );
		$this->assertStringContainsString( '\u003C/script\u003E', $output );
		$this->assertStringContainsString( '\u0026', $output );
	}

	private function set_state( string $state ): void {
		Plugin::$instance->experiments->add_feature( Module::get_code_interactions_experiment_data() );
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, $state );
	}
}
