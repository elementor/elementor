<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Mcp\Abilities\Interactions_Schema_Resource_Ability;
use Elementor\Plugin;
use Elementor\Utils;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 * @group Elementor\Modules\Interactions
 */
class Test_Interactions_Schema_Resource_Ability extends TestCase {

	protected function setUp(): void {
		parent::setUp();

		Plugin::$instance->experiments->add_feature( Interactions_Module::get_code_interactions_experiment_data() );
	}

	protected function tearDown(): void {
		remove_filter( Interactions_Module::CODE_INTERACTIONS_AVAILABLE_FILTER, '__return_false' );
		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);

		parent::tearDown();
	}

	private function animation_schema(): array {
		$payload = json_decode( ( new Interactions_Schema_Resource_Ability() )->execute(), true );

		return $payload['properties']['animation'];
	}

	public function test_execute__hides_the_code_effect_while_the_experiment_is_inactive() {
		// Act.
		$animation = $this->animation_schema();

		// Assert.
		$this->assertArrayNotHasKey( 'code_effect', $animation['properties'] );
		$this->assertNotContains( 'code', $animation['properties']['effect']['enum'] );
	}

	public function test_execute__hides_the_code_effect_when_turned_off_by_the_availability_filter() {
		// Arrange.
		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		add_filter( Interactions_Module::CODE_INTERACTIONS_AVAILABLE_FILTER, '__return_false' );

		// Act.
		$animation = $this->animation_schema();

		// Assert.
		$this->assertArrayNotHasKey( 'code_effect', $animation['properties'] );
		$this->assertNotContains( 'code', $animation['properties']['effect']['enum'] );
	}

	public function test_execute__hides_the_code_effect_without_pro_even_when_the_experiment_is_active() {
		// Arrange.
		if ( Utils::has_pro() ) {
			$this->markTestSkipped( 'Only relevant when Pro is not installed.' );
		}

		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);

		// Act.
		$animation = $this->animation_schema();

		// Assert.
		$this->assertArrayNotHasKey( 'code_effect', $animation['properties'] );
		$this->assertNotContains( 'code', $animation['properties']['effect']['enum'] );
	}

	public function test_execute__exposes_the_code_effect_to_pro_once_the_experiment_is_active() {
		// Arrange.
		if ( ! Utils::has_pro() ) {
			$this->markTestSkipped( 'The code effect is hidden from the MCP schema without Pro.' );
		}

		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);

		// Act.
		$animation = $this->animation_schema();

		// Assert.
		$this->assertArrayHasKey( 'code_effect', $animation['properties'] );
		$this->assertContains( 'code', $animation['properties']['effect']['enum'] );
	}

	public function test_execute__exposes_code_effect_option_bounds_and_selected_hint_when_experiment_is_active() {
		// Arrange.
		if ( ! Utils::has_pro() ) {
			$this->markTestSkipped( 'The code effect is hidden from the MCP schema without Pro.' );
		}

		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);

		// Act.
		$animation = $this->animation_schema();
		$code_effect = $animation['properties'][ Code_Effect_Prop_Type::ANIMATION_KEY ];
		$options_schema = $code_effect['properties']['options']['properties']['value'];

		// Assert.
		$this->assertSame( Code_Effect_Options_Prop_Type::MIN_OPTIONS, $options_schema['minItems'] );
		$this->assertSame( Code_Effect_Options_Prop_Type::MAX_OPTIONS, $options_schema['maxItems'] );
		$this->assertStringContainsString(
			'Index of the option that runs',
			$code_effect['properties']['selected']['description'] ?? ''
		);
	}
}
