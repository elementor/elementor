<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Schema_Resolver;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Resolved_Widget_Settings;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Render_Settings;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Initial_States;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Render_Classes;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Detaches_Booted_Module_Render_Hooks;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Initial_State_Handler_Widget_Fixture;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Initial_State_Widget_Fixture;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Position_Dynamic_Tag;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/detaches-booted-module-render-hooks.php';
require_once __DIR__ . '/../fixtures/initial-state-handler-widget-fixture.php';
require_once __DIR__ . '/../fixtures/initial-state-widget-fixture.php';
require_once __DIR__ . '/../fixtures/position-dynamic-tag.php';

class Test_Initial_States extends Elementor_Test_Base {
	use Detaches_Booted_Module_Render_Hooks;

	const LATE_PRIORITY = 20;

	private Native_Widgets $native_widgets;

	public function setUp(): void {
		parent::setUp();

		$this->native_widgets = Native_Widgets::make( [ Initial_State_Widget_Fixture::class ] );
	}

	public function tearDown(): void {
		remove_all_filters( Widget_Render_Settings::FILTER );
		Plugin::$instance->dynamic_tags->unregister( Position_Dynamic_Tag::NAME );
		Migrations_Orchestrator::destroy();

		parent::tearDown();
	}

	/**
	 * @dataProvider initial_position_provider
	 */
	public function test_render__only_the_initial_item_starts_in_the_state( ?array $position, string $expected_card_id ) {
		// Arrange.
		$this->register_render_hooks( $this->native_widgets );

		// Act.
		$html = $this->render( $this->document( $position ) );

		// Assert.
		$this->assert_only_selected_card( $expected_card_id, $html );
	}

	public function initial_position_provider(): array {
		return [
			'unset uses the default' => [ null, 'card2' ],
			'first' => [ Number_Prop_Type::generate( 1 ), 'card1' ],
			'below range uses the first' => [ Number_Prop_Type::generate( 0 ), 'card1' ],
			'above range uses the last' => [ Number_Prop_Type::generate( 9 ), 'card3' ],
			'another type uses the default, like the editor' => [ String_Prop_Type::generate( '3' ), 'card2' ],
		];
	}

	/**
	 * @dataProvider dynamic_position_provider
	 */
	public function test_render__uses_the_value_of_a_dynamic_tag( string $tag_content, string $expected_card_id ) {
		// Arrange.
		$this->register_render_hooks( $this->native_widgets );
		$this->register_position_tag( $tag_content );

		// Act.
		$html = $this->render( $this->document( $this->dynamic_position() ) );

		// Assert.
		$this->assert_only_selected_card( $expected_card_id, $html );
	}

	public function dynamic_position_provider(): array {
		return [
			'number' => [ '3', 'card3' ],
			'not a number uses the default' => [ 'third', 'card2' ],
			'empty uses the default' => [ '', 'card2' ],
		];
	}

	public function test_render__runs_a_dynamic_tag_once_per_render_of_a_widget_with_a_handler() {
		// Arrange.
		$this->register_render_hooks( Native_Widgets::make( [ Initial_State_Handler_Widget_Fixture::class ] ) );
		$this->register_position_tag( '1' );
		$document = $this->document( $this->dynamic_position() );

		// Act.
		$first_html = $this->render( $document );
		$first_count = Position_Dynamic_Tag::$render_count;

		Position_Dynamic_Tag::$content = '3';
		$second_html = $this->render( $document );

		// Assert.
		$this->assertSame( 1, $first_count );
		$this->assertSame( 2, Position_Dynamic_Tag::$render_count );
		$this->assert_only_selected_card( 'card1', $first_html );
		$this->assert_only_selected_card( 'card3', $second_html );
		$this->assertStringContainsString( '&quot;initial_card&quot;&#x3A;&quot;3&quot;', $second_html );
	}

	public function test_render__starts_on_the_right_item_after_the_saved_setting_is_migrated() {
		// Arrange.
		$this->register_render_hooks( $this->native_widgets );
		add_filter( Schema_Resolver::WIDGET_CONFIG_SCHEMA_FILTER, [ $this, 'get_fixture_schema' ], self::LATE_PRIORITY, 2 );
		Migrations_Orchestrator::destroy();

		$elements = [
			$this->document( [
				'$$type' => Size_Prop_Type::get_key(),
				'value' => [
					'size' => 3,
					'unit' => 'ms',
				],
			] ),
		];

		// Act.
		$has_changes = Migrations_Orchestrator::make( dirname( __DIR__, 6 ) . '/migrations/' )->migrate_data( $elements );
		$html = $this->render( $elements[0] );

		remove_filter( Schema_Resolver::WIDGET_CONFIG_SCHEMA_FILTER, [ $this, 'get_fixture_schema' ], self::LATE_PRIORITY );

		// Assert.
		$this->assertTrue( $has_changes );
		$this->assertSame( Number_Prop_Type::generate( 3 ), $elements[0]['widget']['config']['initial_card'] );
		$this->assert_only_selected_card( 'card3', $html );
	}

	public function get_fixture_schema( $schema, string $widget_id ) {
		return Initial_State_Widget_Fixture::ID === $widget_id ? $this->native_widgets->get_settings_schema( $widget_id ) : $schema;
	}

	public function test_validate__accepts_a_repeater_item_with_a_number_setting() {
		// Act.
		$result = Widget_Definition_Validator::make( $this->native_widgets )->validate( Initial_State_Widget_Fixture::definition()->build() );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_initial_state_provider
	 */
	public function test_validate__rejects_an_invalid_initial_state( string $part, string $state, string $setting, string $invalid_key ) {
		// Arrange.
		$definition = Initial_State_Widget_Fixture::definition()->build();
		$definition['initial_states'] = [ compact( 'part', 'state', 'setting' ) ];

		// Act.
		$result = Widget_Definition_Validator::make( $this->native_widgets )->validate( $definition );

		// Assert.
		$this->assertSame( "initial_states.0.{$invalid_key}: " . Definition_Error_Codes::INITIAL_STATE_INVALID, $result->errors()->to_string() );
	}

	/**
	 * @dataProvider malformed_initial_states_provider
	 */
	public function test_validate__rejects_malformed_initial_states( $initial_states, string $expected_error ) {
		// Arrange.
		$definition = Initial_State_Widget_Fixture::definition()->build();
		$definition['initial_states'] = $initial_states;

		// Act.
		$result = Widget_Definition_Validator::make( $this->native_widgets )->validate( $definition );

		// Assert.
		$this->assertSame( $expected_error, $result->errors()->to_string() );
	}

	public function malformed_initial_states_provider(): array {
		$valid = [
			'part' => 'card',
			'state' => Style_States::SELECTED,
			'setting' => 'initial_card',
		];

		return [
			'not an array' => [ 'card', 'initial_states: ' . Definition_Error_Codes::INITIAL_STATE_INVALID ],
			'entry that is not an array' => [ [ 'card' ], 'initial_states.0: ' . Definition_Error_Codes::INITIAL_STATE_INVALID ],
			'unknown key in an entry' => [ [ $valid + [ 'extra' => true ] ], 'initial_states.0.extra: ' . Definition_Error_Codes::DEFINITION_KEY_UNKNOWN ],
			'same part and state twice' => [ [ $valid, $valid ], 'initial_states.1: ' . Definition_Error_Codes::INITIAL_STATE_INVALID ],
		];
	}

	public function invalid_initial_state_provider(): array {
		return [
			'part that does not repeat' => [ 'cards', Style_States::SELECTED, 'initial_card', 'part' ],
			'pseudo state' => [ 'card', Style_States::HOVER, 'initial_card', 'state' ],
			'missing setting' => [ 'card', Style_States::SELECTED, 'missing', 'setting' ],
			'setting that is not a number' => [ 'card', Style_States::SELECTED, 'name', 'setting' ],
		];
	}

	private function document( ?array $position ): array {
		$marker = [
			'id' => Initial_State_Widget_Fixture::ID,
			'version' => 1,
		];

		if ( null !== $position ) {
			$marker['config'] = [ 'initial_card' => $position ];
		}

		return [
			'id' => 'root',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => $marker,
			'settings' => [],
			'elements' => [
				[
					'id' => 'cards',
					'elType' => 'e-flexbox',
					'part' => 'cards',
					'settings' => [],
					'elements' => array_map( fn ( string $id ) => [
						'id' => $id,
						'elType' => 'e-flexbox',
						'part' => 'card',
						'settings' => [],
						'elements' => [],
					], [ 'card1', 'card2', 'card3' ] ),
				],
			],
		];
	}

	private function render( array $element ): string {
		ob_start();
		Plugin::$instance->elements_manager->create_element_instance( $element )->print_element();

		return (string) ob_get_clean();
	}

	private function register_render_hooks( Native_Widgets $native_widgets ): void {
		$this->detach_booted_module_render_hooks();

		$definition = Initial_State_Widget_Fixture::definition()->build();
		$rendered_parts = new Rendered_Widget_Parts();
		$resolved_settings = new Resolved_Widget_Settings( $native_widgets );
		$initial_states = new Initial_States( $native_widgets, $resolved_settings );

		$rendered_parts->register_hooks();
		$resolved_settings->register_hooks();
		( new Widget_Render_Settings( $native_widgets, $resolved_settings ) )->register_hooks();
		( new Widget_Render_Classes( fn () => [ Initial_State_Widget_Fixture::ID => $definition ], $rendered_parts, $initial_states ) )->register_hooks();
	}

	private function register_position_tag( string $content ): void {
		Position_Dynamic_Tag::$content = $content;
		Position_Dynamic_Tag::$render_count = 0;
		Plugin::$instance->dynamic_tags->register( new Position_Dynamic_Tag() );
	}

	private function dynamic_position(): array {
		return Dynamic_Prop_Type::generate( [
			'name' => Position_Dynamic_Tag::NAME,
			'settings' => [],
		] );
	}

	private function assert_only_selected_card( string $expected_card_id, string $html ): void {
		preg_match_all( '/<div[^>]*class="[^"]*\be--selected\b[^"]*"[^>]*>/', $html, $matches );

		$this->assertCount( 1, $matches[0] );
		$this->assertStringContainsString( 'data-id="' . $expected_card_id . '"', $matches[0][0] );
	}
}
