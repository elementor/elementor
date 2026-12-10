<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Core_Widgets;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';

class Test_Widget_Settings_Definition extends Elementor_Test_Base {
	private Widget_Definition_Validator $validator;

	public function setUp(): void {
		parent::setUp();

		$this->validator = Widget_Definition_Validator::make( Core_Widgets::make( [ Settings_Widget_Fixture::class ] ) );
	}

	public function test_build__emits_the_settings_schema_and_controls() {
		// Act.
		$settings = Settings_Widget_Fixture::definition()->build()[ Widget_Definition::SETTINGS_KEY ];

		// Assert.
		$schema = $settings[ Widget_Definition::SETTINGS_SCHEMA_KEY ];

		$this->assertSame( [ 'duration', 'message' ], array_keys( $schema ) );
		$this->assertSame( [ 'duration', 'message' ], array_map( fn ( $control ) => $control->get_bind(), $settings[ Widget_Definition::SETTINGS_CONTROLS_KEY ] ) );
	}

	public function test_build__adds_dynamic_tags_to_the_settings_schema() {
		// Act.
		$schema = Settings_Widget_Fixture::definition()->build()[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ];

		// Assert.
		$this->assertInstanceOf( Union_Prop_Type::class, $schema['message'] );
		$this->assertInstanceOf( Dynamic_Prop_Type::class, $schema['message']->get_prop_type( Dynamic_Prop_Type::get_key() ) );
	}

	public function test_build__omits_settings_when_none_are_declared() {
		// Act.
		$definition = Widget_Definition::make( 'test/plain' )->build();

		// Assert.
		$this->assertArrayNotHasKey( Widget_Definition::SETTINGS_KEY, $definition );
	}

	public function test_validate__accepts_settings_on_a_core_widget() {
		// Act.
		$result = $this->validator->validate( Settings_Widget_Fixture::definition()->build() );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_settings_on_a_widget_that_is_not_a_core_widget() {
		// Arrange.
		$validator = Widget_Definition_Validator::make( Core_Widgets::make( [] ) );

		// Act.
		$result = $validator->validate( Settings_Widget_Fixture::definition()->build() );

		// Assert.
		$this->assertStringContainsString( 'settings: ' . Definition_Error_Codes::SETTINGS_UNSUPPORTED, $result->errors()->to_string() );
	}

	public function test_validate__rejects_settings_on_a_site_widget() {
		// Arrange.
		$definition = array_merge( Settings_Widget_Fixture::definition()->build(), [ 'source' => Widget_Definition::SOURCE_SITE ] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString( 'settings: ' . Definition_Error_Codes::SETTINGS_UNSUPPORTED, $result->errors()->to_string() );
	}

	public function test_validate__rejects_settings_on_a_root_that_cannot_print_them() {
		// Arrange.
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition['template']['elType'] = 'e-tabs';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString( 'settings: ' . Definition_Error_Codes::SETTINGS_ROOT_INVALID, $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_settings_provider
	 */
	public function test_validate__rejects_invalid_settings( callable $break_settings, string $expected_error ) {
		// Arrange.
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition[ Widget_Definition::SETTINGS_KEY ] = $break_settings( $definition[ Widget_Definition::SETTINGS_KEY ] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString( $expected_error, $result->errors()->to_string() );
	}

	public function invalid_settings_provider(): array {
		return [
			'not an object' => [
				fn () => 'duration',
				'settings: ' . Definition_Error_Codes::DEFINITION_INVALID,
			],
			'unknown key' => [
				fn ( array $settings ) => array_merge( $settings, [ 'defaults' => [] ] ),
				'settings.defaults: ' . Definition_Error_Codes::DEFINITION_KEY_UNKNOWN,
			],
			'key does not match the pattern' => [
				function ( array $settings ) {
					$settings['schema']['Bad-Key'] = String_Prop_Type::make();
					$settings['controls'][] = Text_Control::bind_to( 'Bad-Key' );

					return $settings;
				},
				'settings.schema.Bad-Key: ' . Definition_Error_Codes::SETTING_KEY_INVALID,
			],
			'not a prop type' => [
				function ( array $settings ) {
					$settings['schema']['speed'] = [ 'kind' => 'plain' ];
					$settings['controls'][] = Number_Control::bind_to( 'speed' );

					return $settings;
				},
				'settings.schema.speed: ' . Definition_Error_Codes::SETTING_INVALID,
			],
			'invalid default' => [
				function ( array $settings ) {
					$settings['schema']['speed'] = Number_Prop_Type::make()->default( 'fast' );
					$settings['controls'][] = Number_Control::bind_to( 'speed' );

					return $settings;
				},
				'settings.schema.speed: ' . Definition_Error_Codes::SETTING_DEFAULT_INVALID,
			],
			'control bound to an undeclared key' => [
				function ( array $settings ) {
					$settings['controls'][] = Number_Control::bind_to( 'speed' );

					return $settings;
				},
				'settings.controls.2: ' . Definition_Error_Codes::SETTING_CONTROL_INVALID,
			],
			'two controls for one setting' => [
				function ( array $settings ) {
					$settings['controls'][] = Number_Control::bind_to( 'duration' );

					return $settings;
				},
				'settings.controls.2: ' . Definition_Error_Codes::SETTING_CONTROL_INVALID,
			],
			'setting without a control' => [
				function ( array $settings ) {
					array_pop( $settings['controls'] );

					return $settings;
				},
				'settings.schema.message: ' . Definition_Error_Codes::SETTING_CONTROL_INVALID,
			],
		];
	}

	public function test_validate__rejects_a_field_targeting_an_undeclared_setting() {
		// Arrange.
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition['general'][0]['fields'][1]['target'] = [ 'setting' => 'speed' ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString(
			'general.0.fields.1.target.setting: ' . Definition_Error_Codes::TARGET_SETTING_NOT_FOUND,
			$result->errors()->to_string()
		);
	}

	public function test_validate__rejects_a_repeater_field_targeting_a_setting() {
		// Arrange.
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition['general'][] = [
			'repeater' => 'labels',
			'label' => 'Labels',
			'item' => 'label',
			'container' => 'root',
			'item_fields' => [
				[
					'label' => 'Duration',
					'target' => [ 'setting' => 'duration' ],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString(
			'general.1.item_fields.0.target.part: ' . Definition_Error_Codes::TARGET_PART_NOT_FOUND,
			$result->errors()->to_string()
		);
	}

	public function test_validate__rejects_a_removable_setting_field() {
		// Arrange.
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition['general'][0]['fields'][1]['removable'] = true;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString(
			'general.0.fields.1.removable: ' . Definition_Error_Codes::REMOVABLE_PART_INVALID,
			$result->errors()->to_string()
		);
	}

	public function test_core_widgets__returns_the_settings_schema_of_a_core_widget() {
		// Arrange.
		$core_widgets = Core_Widgets::make( [ Settings_Widget_Fixture::class ] );

		// Act.
		$schema = $core_widgets->get_settings_schema( Settings_Widget_Fixture::ID );

		// Assert.
		$this->assertSame( [ 'duration', 'message' ], array_keys( $schema ) );
		$this->assertSame( [], $core_widgets->get_settings_schema( 'test/unknown' ) );
	}

	/**
	 * @dataProvider core_definitions_provider
	 */
	public function test_core_widgets__core_definition_id_matches_its_id_constant( string $core_definition ) {
		// Act.
		$definition = $core_definition::definition()->build();

		// Assert.
		$this->assertSame( $core_definition::ID, $definition['id'] );
		$this->assertTrue( Core_Widgets::make()->has( $core_definition::ID ) );
	}

	public function core_definitions_provider(): array {
		return array_map( fn ( string $core_definition ) => [ $core_definition ], Module::CORE_DEFINITIONS );
	}
}
