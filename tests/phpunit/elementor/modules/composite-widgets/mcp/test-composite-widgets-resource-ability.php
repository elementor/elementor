<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Composite_Widgets_Resource_Ability;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\Mcp\Module as Mcp_Module;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';

class Test_Composite_Widgets_Resource_Ability extends Elementor_Test_Base {

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		$this->registry = Composite_Widgets_Registry_Factory::make();
	}

	public function tearDown(): void {
		remove_all_filters( Composite_Widgets_Module::CAN_INSERT_FILTER );

		parent::tearDown();
	}

	public function test_execute__describes_each_widget_with_its_parts_and_fields() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$resource = $this->read_resource();

		// Assert.
		$widget = $resource['widgets'][ Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ];

		$this->assertSame( [
			'root' => [ 'type' => 'e-flexbox' ],
			'title' => [ 'type' => 'e-heading' ],
			'content' => [
				'type' => 'e-flexbox',
				'slot' => true,
			],
		], $widget['parts'] );
		$this->assertTrue( $widget['insertable'] );
		$this->assertFalse( $widget['archived'] );
		$this->assertCount( 1, $widget['fields'] );
		$this->assertSame( [
			'part' => 'title',
			'prop' => 'title',
		], $widget['fields'][0]['target'] );
		$this->assertContains( Escaped_Html_Prop_Type::get_key(), $widget['fields'][0]['prop_types'] );
		$this->assertArrayNotHasKey( 'schema', $widget['fields'][0] );
		$this->assertContains( 'e-heading', $resource['allowed_part_types'] );
		$this->assertStringContainsString( '<e-widget', implode( ' ', $resource['usage'] ) );
		$this->assertStringContainsString( 'description', implode( ' ', $resource['usage'] ) );
		$this->assertStringContainsString( 'elementor/get-widget-schemas', implode( ' ', $resource['usage'] ) );

		$repeater_parts = $resource['widgets'][ Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID ]['parts'];
		$this->assertTrue( $repeater_parts['item_title']['repeated'] );
		$this->assertArrayNotHasKey( 'repeated', $repeater_parts['items'] );
	}

	public function test_execute__lists_each_repeater_with_its_range_and_fields() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$widget = $this->read_resource()['widgets'][ Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID ];

		// Assert.
		$repeater = $widget['repeaters'][0];

		$this->assertSame( [], $widget['fields'] );
		$this->assertSame( 'items', $repeater['id'] );
		$this->assertSame( 'item', $repeater['item'] );
		$this->assertSame( 'items', $repeater['container'] );
		$this->assertSame( 0, $repeater['min'] );
		$this->assertNull( $repeater['max'] );
		$this->assertSame( [ 'part' => 'item_title', 'prop' => 'title' ], $repeater['item_fields'][0]['target'] );
		$this->assertContains( Escaped_Html_Prop_Type::get_key(), $repeater['item_fields'][0]['prop_types'] );
		$this->assertArrayNotHasKey( 'schema', $repeater['item_fields'][0] );
		$this->assertSame( [], $repeater['list_fields'] );
	}

	public function test_execute__lists_each_preset_with_its_default_and_options_without_styles() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$resource = $this->read_resource();

		// Assert.
		$this->assertSame( [
			[
				'id' => Composite_Widgets_Registry_Factory::PRESET_ID,
				'label' => 'Tone',
				'default' => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID,
				'options' => [
					[
						'id' => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID,
						'label' => 'Light',
					],
					[
						'id' => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
						'label' => 'Dark',
					],
				],
			],
		], $resource['widgets'][ Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ]['presets'] );
		$this->assertSame( [], $resource['widgets'][ Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID ]['presets'] );
	}

	/**
	 * @dataProvider experiment_states_provider
	 */
	public function test_get_composite_widgets_abilities__adds_the_resource_only_with_the_experiment( string $state, bool $expected_registered ) {
		// Arrange.
		$original_state = Plugin::$instance->experiments->get_features( Composite_Widgets_Module::EXPERIMENT_NAME )['default'];
		Plugin::$instance->experiments->set_feature_default_state( Composite_Widgets_Module::EXPERIMENT_NAME, $state );

		// Act.
		$abilities = Mcp_Module::get_composite_widgets_abilities();

		// Assert.
		Plugin::$instance->experiments->set_feature_default_state( Composite_Widgets_Module::EXPERIMENT_NAME, $original_state );
		$this->assertSame( $expected_registered, ! empty( $abilities ) && $abilities[0] instanceof Composite_Widgets_Resource_Ability );
	}

	public function experiment_states_provider(): array {
		return [
			'active' => [ Experiments_Manager::STATE_ACTIVE, true ],
			'inactive' => [ Experiments_Manager::STATE_INACTIVE, false ],
		];
	}

	/**
	 * @dataProvider insertable_provider
	 */
	public function test_execute__flags_site_widgets_that_cant_be_inserted( string $widget_id, ?bool $provider_answer, bool $expected_insertable ) {
		// Arrange.
		$this->act_as_admin();

		if ( null !== $provider_answer ) {
			add_filter( Composite_Widgets_Module::CAN_INSERT_FILTER, fn () => $provider_answer );
		}

		// Act.
		$resource = $this->read_resource();

		// Assert.
		$this->assertSame( $expected_insertable, $resource['widgets'][ $widget_id ]['insertable'] );
	}

	public function insertable_provider(): array {
		return [
			'no provider answer' => [ Composite_Widgets_Registry_Factory::SITE_WIDGET_ID, null, true ],
			'provider refuses' => [ Composite_Widgets_Registry_Factory::SITE_WIDGET_ID, false, false ],
		];
	}

	public function test_execute__hides_archived_widgets_that_stay_registered() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$resource = $this->read_resource();

		// Assert.
		$this->assertArrayNotHasKey( Composite_Widgets_Registry_Factory::ARCHIVED_SITE_WIDGET_ID, $resource['widgets'] );
		$this->assertArrayHasKey( Composite_Widgets_Registry_Factory::SITE_WIDGET_ID, $resource['widgets'] );
		$this->assertArrayHasKey( Composite_Widgets_Registry_Factory::ARCHIVED_SITE_WIDGET_ID, $this->registry->all() );
	}

	/**
	 * @return array{widgets: array<string, array>, allowed_part_types: string[]}
	 */
	private function read_resource(): array {
		$resource = json_decode( ( new Composite_Widgets_Resource_Ability( $this->registry ) )->execute(), true );
		$resource['widgets'] = array_column( $resource['widgets'], null, 'id' );

		return $resource;
	}
}
