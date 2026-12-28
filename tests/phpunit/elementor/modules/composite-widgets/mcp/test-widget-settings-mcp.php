<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Prop_Sensitivity;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Schema_Builder;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Settings_Choice;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Structure_View;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';

class Test_Widget_Settings_Mcp extends Elementor_Test_Base {
	const CONFIG_ID = 'timer';
	const DURATION = 5;
	const SENSITIVE_KEY = 'api_key';

	public function test_apply__stores_resolved_settings_on_the_root_marker() {
		// Arrange.
		$instance = $this->instance();
		$errors = [];
		$warnings = Warnings_Bag::make();
		$config = [ 'settings' => [ 'duration' => self::DURATION, 'message' => 'Done' ] ];

		// Act.
		Widget_Settings_Choice::apply( $instance, self::CONFIG_ID, $config, $this->definition(), $errors, $warnings );

		// Assert.
		$this->assertSame( [], $errors );
		$this->assertTrue( $warnings->is_empty() );
		$this->assertSame( [
			'duration' => Number_Prop_Type::generate( self::DURATION ),
			'message' => String_Prop_Type::generate( 'Done' ),
		], $instance[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] );
	}

	public function test_apply__skips_unknown_and_invalid_settings_with_warnings() {
		// Arrange.
		$instance = $this->instance();
		$errors = [];
		$warnings = Warnings_Bag::make();
		$config = [ 'settings' => [ 'speed' => 1, 'duration' => [ 'fast' ], 'message' => 'Done' ] ];

		// Act.
		Widget_Settings_Choice::apply( $instance, self::CONFIG_ID, $config, $this->definition(), $errors, $warnings );

		// Assert.
		$this->assertSame( [], $errors );
		$this->assertSame(
			[ Widget_Settings_Choice::SETTING_NOT_FOUND_WARNING, Widget_Settings_Choice::SETTING_INVALID_WARNING ],
			$warnings->codes()
		);
		$this->assertSame(
			[ 'message' => String_Prop_Type::generate( 'Done' ) ],
			$instance[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]
		);
	}

	public function test_apply__treats_a_sensitive_setting_as_unknown() {
		// Arrange.
		$instance = $this->instance();
		$errors = [];
		$warnings = Warnings_Bag::make();
		$config = [ 'settings' => [ self::SENSITIVE_KEY => 'secret' ] ];

		// Act.
		Widget_Settings_Choice::apply( $instance, self::CONFIG_ID, $config, $this->definition_with_sensitive_setting(), $errors, $warnings );

		// Assert.
		$this->assertSame( [ Widget_Settings_Choice::SETTING_NOT_FOUND_WARNING ], $warnings->codes() );
		$this->assertArrayNotHasKey( Widget_Markers::CONFIG_KEY, $instance[ Widget_Markers::WIDGET_KEY ] );
	}

	public function test_structure_view__hides_a_stored_sensitive_setting() {
		// Arrange.
		$node = $this->instance();
		$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = [
			'duration' => Number_Prop_Type::generate( self::DURATION ),
			self::SENSITIVE_KEY => String_Prop_Type::generate( 'secret' ),
		];

		$index = Widget_Structure_View::index_widgets( [ $node ], $this->registry( $this->definition_with_sensitive_setting() ), false );

		// Act.
		$skeleton = Widget_Structure_View::add_markers( [], $node, [], [], $index[ Widget_Structure_View::SETTINGS_KEY ] );

		// Assert.
		$this->assertSame(
			[ 'duration' => self::DURATION ],
			$skeleton[ Widget_Markers::WIDGET_KEY ][ Widget_Structure_View::SETTINGS_KEY ]
		);
	}

	public function test_apply__rejects_settings_that_are_not_a_map() {
		// Arrange.
		$instance = $this->instance();
		$errors = [];

		// Act.
		Widget_Settings_Choice::apply( $instance, self::CONFIG_ID, [ 'settings' => 'fast' ], $this->definition(), $errors, Warnings_Bag::make() );

		// Assert.
		$this->assertCount( 1, $errors );
		$this->assertArrayNotHasKey( Widget_Markers::CONFIG_KEY, $instance[ Widget_Markers::WIDGET_KEY ] );
	}

	public function test_schema_builder__lists_the_widget_settings_with_their_labels_and_schemas() {
		// Act.
		$schema = Widget_Schema_Builder::build( $this->definition() );

		// Assert.
		$this->assertSame( [ 'duration', 'message' ], array_column( $schema['settings'], 'key' ) );
		$this->assertSame( [ 'Duration', 'Message' ], array_column( $schema['settings'], 'label' ) );
		$this->assertNotNull( $schema['settings'][0]['schema'] );
		$this->assertSame( [ 'label' ], array_column( array_column( $schema['fields'], 'target' ), 'part' ) );
	}

	public function test_schema_builder__leaves_out_settings_agents_cannot_configure() {
		// Arrange.
		$definition = $this->definition();
		$definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ]['internal'] = String_Prop_Type::make()
			->meta( 'llm_configurable', false );

		// Act.
		$schema = Widget_Schema_Builder::build( $definition );

		// Assert.
		$this->assertSame( [ 'duration', 'message' ], array_column( $schema['settings'], 'key' ) );
	}

	public function test_structure_view__shows_plain_settings_that_can_be_written_back() {
		// Arrange.
		$stored = [ 'duration' => Number_Prop_Type::generate( self::DURATION ) ];
		$node = $this->instance();
		$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = $stored;

		$index = Widget_Structure_View::index_widgets( [ $node ], $this->registry(), false );

		// Act.
		$skeleton = Widget_Structure_View::add_markers( [], $node, [], [], $index[ Widget_Structure_View::SETTINGS_KEY ] );

		// Assert.
		$shown = $skeleton[ Widget_Markers::WIDGET_KEY ][ Widget_Structure_View::SETTINGS_KEY ];
		$this->assertSame( [ 'duration' => self::DURATION ], $shown );

		$instance = $this->instance();
		$errors = [];
		Widget_Settings_Choice::apply( $instance, self::CONFIG_ID, [ 'settings' => $shown ], $this->definition(), $errors, Warnings_Bag::make() );
		$this->assertSame( $stored, $instance[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] );
	}

	private function registry( ?array $definition = null ): Widgets_Definitions_Registry {
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make( Native_Widgets::make( [ Settings_Widget_Fixture::class ] ) ),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			fn () => null
		);

		$registry->register( $definition ?? $this->definition() );

		return $registry;
	}

	private function definition(): array {
		return Settings_Widget_Fixture::definition()->build();
	}

	private function definition_with_sensitive_setting(): array {
		$definition = $this->definition();
		$definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ][ self::SENSITIVE_KEY ] = String_Prop_Type::make()
			->meta( Prop_Sensitivity::sensitive() );
		$definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_CONTROLS_KEY ][] = Text_Control::bind_to( self::SENSITIVE_KEY );

		return $definition;
	}

	private function instance(): array {
		return [
			'id' => 'root',
			'elType' => 'e-flexbox',
			'part' => 'root',
			Widget_Markers::WIDGET_KEY => [
				'id' => Settings_Widget_Fixture::ID,
				'version' => 1,
			],
		];
	}
}
