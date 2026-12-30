<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Definitions\Validation\Events_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Fields_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Initial_States_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Interactions_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Settings_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Shape_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Style_Preset_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use JsonSchema\Validator;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/settings-widget-fixture.php';

class Test_Widget_Definition_Schema extends TestCase {
	const SCHEMA_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/';
	const SCHEMA_FILE = self::SCHEMA_DIR . 'widget-definition.schema.json';
	const EXAMPLES_DIR = self::SCHEMA_DIR . 'examples/';
	const ICON_BUTTON_FIXTURE = __DIR__ . '/fixtures/icon-button.json';

	/**
	 * @dataProvider example_files_provider
	 */
	public function test_example__matches_schema( string $example_file ) {
		// Arrange.
		$definition = $this->read_json( self::EXAMPLES_DIR . $example_file );

		// Act.
		$errors = $this->validate( $definition );

		// Assert.
		$this->assertSame( [], $errors );
	}

	public function test_template_node_keys__match_the_schema_template_node() {
		// Arrange.
		$schema = $this->read_json_as_array( self::SCHEMA_FILE );

		// Act.
		$schema_keys = array_keys( $schema['definitions']['templateNode']['properties'] );

		// Assert.
		$this->assertEqualsCanonicalizing( $schema_keys, Template_Rules::TEMPLATE_NODE_KEYS );
	}

	/**
	 * @dataProvider validated_key_lists_provider
	 */
	public function test_validated_keys__match_the_schema_properties( ?string $definition_name, array $validated_keys ) {
		// Arrange.
		$schema = $this->read_json_as_array( self::SCHEMA_FILE );
		$schema_node = null === $definition_name ? $schema : $schema['definitions'][ $definition_name ];

		// Act.
		$schema_keys = array_keys( $schema_node['properties'] );

		// Assert.
		$this->assertEqualsCanonicalizing( $schema_keys, $validated_keys );
	}

	public function test_preset_options_limit__matches_the_validator() {
		// Arrange.
		$schema = $this->read_json_as_array( self::SCHEMA_FILE );

		// Act.
		$max_options = $schema['definitions']['preset']['properties']['options']['maxItems'];

		// Assert.
		$this->assertSame( Style_Preset_Rules::MAX_OPTIONS_PER_PRESET, $max_options );
	}

	public function test_presets_limit__matches_the_schema_description() {
		// Arrange.
		$schema = $this->read_json_as_array( self::SCHEMA_FILE );

		// Act.
		$description = $schema['definitions']['styleSection']['properties']['fields']['description'];

		// Assert.
		$this->assertStringContainsString( 'at most ' . Style_Preset_Rules::MAX_PRESETS . ' presets', $description );
	}

	public function test_preset_option_with_empty_styles__matches_schema() {
		// Arrange.
		$definition = $this->read_json( self::ICON_BUTTON_FIXTURE );
		$definition->style->sections[0]->fields[0]->options[0]->styles = new \stdClass();

		// Act.
		$errors = $this->validate( $definition );

		// Assert.
		$this->assertSame( [], $errors );
	}

	public function test_event_name__matches_the_interactions_pattern() {
		// Arrange.
		$schema = $this->read_json_as_array( self::SCHEMA_FILE );

		// Act.
		$max_length = $schema['definitions']['event']['properties']['name']['maxLength'];

		// Assert.
		$this->assertSame( Presets::EVENT_NAME_MAX_LENGTH, $max_length );
	}

	public function validated_key_lists_provider(): array {
		return [
			'definition' => [ null, Shape_Rules::DEFINITION_KEYS ],
			'general section' => [ 'generalSection', Fields_Rules::SECTION_KEYS ],
			'field group' => [ 'fieldGroup', Fields_Rules::GROUP_KEYS ],
			'field' => [ 'field', Fields_Rules::FIELD_KEYS ],
			'repeater' => [ 'repeater', Fields_Rules::REPEATER_KEYS ],
			'interactions' => [ 'interactions', Interactions_Rules::INTERACTIONS_KEYS ],
			'interactions section' => [ 'interactionsSection', Interactions_Rules::SECTION_KEYS ],
			'interactions field' => [ 'interactionsField', Interactions_Rules::FIELD_KEYS ],
			'interactions target' => [ 'interactionsTarget', Interactions_Rules::TARGET_KEYS ],
			'settings' => [ 'settings', Settings_Rules::SETTINGS_KEYS ],
			'event' => [ 'event', Events_Rules::EVENT_KEYS ],
			'initial state' => [ 'initialState', Initial_States_Rules::INITIAL_STATE_KEYS ],
			'setting target' => [ 'settingTarget', [ Fields_Rules::SETTING_TARGET_KEY ] ],
		];
	}

	public function test_definition_with_settings__matches_schema() {
		// Arrange.
		$built = Settings_Widget_Fixture::definition()->build();
		$built['template'] = $this->drop_empty_settings( $built['template'] );
		$definition = $this->to_json_object( $built );

		// Act.
		$errors = $this->validate( $definition );

		// Assert.
		$this->assertSame( [], $errors );
	}

	public function test_slot_field__matches_schema() {
		// Arrange.
		$definition = $this->read_json_as_array( self::ICON_BUTTON_FIXTURE );
		$definition['general'][] = [
			'section' => 'Content',
			'fields' => [
				[
					'label' => 'Slot',
					'target' => [ 'part' => 'content' ],
				],
			],
		];

		// Act.
		$errors = $this->validate( $this->to_json_object( $definition ) );

		// Assert.
		$this->assertSame( [], $errors );
	}

	public function example_files_provider(): array {
		return [
			'pricing card' => [ 'pricing-card.json' ],
		];
	}

	/**
	 * @dataProvider core_definitions_provider
	 */
	public function test_core_definition__matches_schema( string $core_definition ) {
		// Arrange.
		$built = $core_definition::definition()->build();
		$built['template'] = $this->drop_empty_settings( $built['template'] );
		$definition = $this->with_object_option_styles( $this->to_json_object( $built ) );

		// Act.
		$errors = $this->validate( $definition );

		// Assert.
		$this->assertSame( [], $errors );
	}

	public function core_definitions_provider(): array {
		return array_map( fn ( string $core_definition ) => [ $core_definition ], Module::CORE_DEFINITIONS );
	}

	/**
	 * @dataProvider invalid_definitions_provider
	 */
	public function test_invalid_definition__fails_schema( string $definition_file, callable $break_definition ) {
		// Arrange.
		$definition = $this->read_json_as_array( $definition_file );
		$definition = $break_definition( $definition );

		// Act.
		$errors = $this->validate( $this->to_json_object( $definition ) );

		// Assert.
		$this->assertNotEmpty( $errors );
	}

	public function invalid_definitions_provider(): array {
		return [
			'missing template' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['template'] );
					return $definition;
				},
			],
			'id is not namespaced' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['id'] = 'icon-button';
					return $definition;
				},
			],
			'unknown top-level key' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['unknown_key'] = true;
					return $definition;
				},
			],
			'description is not a string' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['description'] = 1;
					return $definition;
				},
			],
			'template root carries the widget marker' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['template']['widget'] = [
						'id' => $definition['id'],
						'version' => $definition['version'],
						'values' => [],
					];
					return $definition;
				},
			],
			'template node carries an element id' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['template']['elements'][0]['id'] = 'a1b2c3';
					return $definition;
				},
			],
			'template node carries styles' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['template']['styles'] = [ 'local-root' => $definition['style']['defaults']['root'] ];
					return $definition;
				},
			],
			'default style key is not a part name' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['style']['defaults']['not-a-part'] = $definition['style']['defaults']['root'];
					return $definition;
				},
			],
			'preset without a default' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['style']['sections'][0]['fields'][0]['default'] );
					return $definition;
				},
			],
			'preset option without styles' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] );
					return $definition;
				},
			],
			'preset with more options than the limit' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$option = $definition['style']['sections'][0]['fields'][0]['options'][0];

					for ( $index = 1; $index <= Style_Preset_Rules::MAX_OPTIONS_PER_PRESET; $index++ ) {
						$definition['style']['sections'][0]['fields'][0]['options'][] = array_merge( $option, [ 'id' => "option_{$index}" ] );
					}

					return $definition;
				},
			],
			'style section without a title' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['style']['sections'][0]['section'] );
					return $definition;
				},
			],
			'style section without fields' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['style']['sections'][0]['fields'] = [];
					return $definition;
				},
			],
			'style field that is neither a preset nor a quick edit' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['style']['sections'][0]['fields'][] = [ 'label' => 'Nothing' ];
					return $definition;
				},
			],
			'replaced appearance list' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['style']['appearance'] = [];
					return $definition;
				},
			],
			'part name does not match the part pattern' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['template']['elements'][0]['part'] = 'feature-icon';
					return $definition;
				},
			],
			'slot is not a boolean' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					$definition['template']['elements'][0]['slot'] = 'yes';
					return $definition;
				},
			],
			'widget node without widgetType' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['template']['elements'][1]['widgetType'] );
					return $definition;
				},
			],
			'field target without part' => [
				self::ICON_BUTTON_FIXTURE,
				function ( array $definition ) {
					unset( $definition['general'][0]['fields'][0]['target']['part'] );
					return $definition;
				},
			],
			'repeater without item' => [
				self::EXAMPLES_DIR . 'pricing-card.json',
				function ( array $definition ) {
					unset( $definition['general'][1]['item'] );
					return $definition;
				},
			],
		];
	}

	private function validate( $definition ): array {
		$validator = new Validator();
		$validator->validate( $definition, $this->read_json( self::SCHEMA_FILE ) );

		return $validator->getErrors();
	}

	private function read_json( string $path ) {
		return json_decode( file_get_contents( $path ) );
	}

	private function read_json_as_array( string $path ): array {
		return json_decode( file_get_contents( $path ), true );
	}

	private function drop_empty_settings( array $node ): array {
		$node = array_filter( $node, fn ( $value, $key ) => ! ( in_array( $key, [ 'settings', 'editor_settings' ], true ) && [] === $value ), ARRAY_FILTER_USE_BOTH );

		if ( isset( $node['elements'] ) ) {
			$node['elements'] = array_map( fn ( array $child ) => $this->drop_empty_settings( $child ), $node['elements'] );
		}

		return $node;
	}

	/**
	 * An option that keeps the defaults has no styles, and PHP encodes an empty map as a list.
	 */
	private function with_object_option_styles( \stdClass $definition ): \stdClass {
		foreach ( $definition->style->sections ?? [] as $section ) {
			foreach ( $section->fields as $field ) {
				foreach ( $field->options ?? [] as $option ) {
					$option->styles = (object) $option->styles;
				}
			}
		}

		return $definition;
	}

	private function to_json_object( array $definition ) {
		return json_decode( wp_json_encode( $definition ) );
	}
}
