<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Style_Preset_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/closed-structure-factory.php';
require_once __DIR__ . '/fixtures/composite-widget-id.php';

class Test_Widget_Definition_Validator extends Elementor_Test_Base {
	const EXAMPLES_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/';
	const LABEL_PATH = 'template.elements.1';

	private Widget_Definition_Validator $validator;

	public function setUp(): void {
		parent::setUp();

		$this->validator = Widget_Definition_Validator::make();
	}

	public function tearDown(): void {
		remove_all_filters( Template_Rules::ALLOWED_PART_TYPES_FILTER );

		parent::tearDown();
	}

	public function test_validate__every_example_is_valid() {
		foreach ( glob( self::EXAMPLES_DIR . '*.json' ) as $file ) {
			// Act.
			$result = $this->validator->validate( $this->read_example( basename( $file ) ) );

			// Assert.
			$this->assertSame( '', $result->errors()->to_string(), basename( $file ) );
		}
	}

	public function test_validate__rejects_non_string_description() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['description'] = 1;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'description', Definition_Error_Codes::DEFINITION_INVALID );
	}

	public function test_validate__accepts_missing_description() {
		// Arrange.
		$definition = $this->icon_button();
		unset( $definition['description'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_invalid_shape_and_stops() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['id'] = 'Not An Id';
		$definition['template']['elements'][0]['elType'] = 'e-tabs';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( 'id: ' . Definition_Error_Codes::DEFINITION_INVALID, $result->errors()->to_string() );
	}

	public function test_validate__rejects_element_id_in_template() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['id'] = 'abc123';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.0', Definition_Error_Codes::TEMPLATE_NODE_INVALID );
	}

	public function test_validate__rejects_invalid_and_duplicate_part_names() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['part'] = 'Icon';
		$definition['template']['elements'][1]['part'] = 'root';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.0.part', Definition_Error_Codes::PART_INVALID );
		$this->assert_has_error( $result, self::LABEL_PATH . '.part', Definition_Error_Codes::PART_DUPLICATE );
	}

	public function test_validate__rejects_element_types_outside_the_allow_list() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['widgetType'] = 'e-tabs';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.0.widgetType', Definition_Error_Codes::PART_TYPE_NOT_ALLOWED );
	}

	public function test_validate__accepts_self_hosted_video_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['widgetType'] = 'e-self-hosted-video';
		$definition['general'][0]['fields'][1] = [
			'label' => 'Video',
			'target' => [
				'part' => 'icon',
				'prop' => 'source',
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__allow_list_is_filterable() {
		// Arrange.
		add_filter( Template_Rules::ALLOWED_PART_TYPES_FILTER, fn ( array $types ) => array_diff( $types, [ 'e-svg' ] ) );

		// Act.
		$result = $this->validator->validate( $this->icon_button() );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.0.widgetType', Definition_Error_Codes::PART_TYPE_NOT_ALLOWED );
	}

	public function test_validate__falls_back_to_default_allow_list_when_filter_returns_non_array() {
		// Arrange.
		add_filter( Template_Rules::ALLOWED_PART_TYPES_FILTER, fn () => 'not-an-array' );

		// Act.
		$result = $this->validator->validate( $this->icon_button() );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__resolves_widgets_and_elements_in_their_own_manager() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][1] = [
			'elType' => 'e-paragraph',
			'part' => 'label',
		];
		$definition['template']['elements'][0] = [
			'elType' => 'widget',
			'widgetType' => 'e-flexbox',
			'part' => 'icon',
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.elType', Definition_Error_Codes::ELEMENT_TYPE_NOT_FOUND );
		$this->assert_has_error( $result, 'template.elements.0.widgetType', Definition_Error_Codes::ELEMENT_TYPE_NOT_FOUND );
	}

	public function test_validate__rejects_widget_type_on_an_element_node() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['widgetType'] = 'e-flexbox';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.widgetType', Definition_Error_Codes::TEMPLATE_NODE_INVALID );
	}

	public function test_validate__rejects_settings_the_element_would_reject_on_save() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][1]['settings']['paragraph'] = [ '$$type' => 'number', 'value' => 5 ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.settings.paragraph', Definition_Error_Codes::TEMPLATE_SETTINGS_INVALID );
	}

	public function test_validate__rejects_styles_on_template_nodes() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][1]['styles'] = [ 'local-label' => [ 'id' => 'local-label' ] ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.styles', Definition_Error_Codes::TEMPLATE_STYLE_INVALID );
	}

	public function test_validate__accepts_layer_names_and_decorative_on_parts() {
		// Arrange.
		$definition = $this->with_glow_part( $this->icon_button(), [
			'title' => 'Glow',
			'decorative' => true,
		] );
		$definition['template']['elements'][1]['editor_settings'] = [ 'title' => 'Button label' ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_editor_settings_provider
	 */
	public function test_validate__rejects_invalid_editor_settings( callable $mutate, string $path ) {
		// Arrange.
		$definition = $mutate( $this->with_glow_part( $this->icon_button(), [] ) );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, $path, Definition_Error_Codes::TEMPLATE_EDITOR_SETTINGS_INVALID );
	}

	public function invalid_editor_settings_provider(): array {
		return [
			'title on the root' => [
				function ( array $definition ) {
					$definition['template']['editor_settings'] = [ 'title' => 'Card' ];
					return $definition;
				},
				'template.editor_settings.title',
			],
			'unknown editor setting' => [
				function ( array $definition ) {
					$definition['template']['elements'][2]['editor_settings'] = [ 'grid_outline' => true ];
					return $definition;
				},
				'template.elements.2.editor_settings.grid_outline',
			],
			'editor_settings that is not an object' => [
				function ( array $definition ) {
					$definition['template']['elements'][1]['editor_settings'] = 'Label';
					return $definition;
				},
				self::LABEL_PATH . '.editor_settings',
			],
		];
	}

	public function test_validate__rejects_default_style_for_a_missing_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['defaults']['missing'] = $definition['style']['defaults']['root'];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.defaults.missing', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
	}

	public function test_validate__rejects_default_style_the_style_parser_rejects() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['defaults']['root']['variants'][0]['meta']['state'] = 'not-a-state';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringContainsString( 'style.defaults.root.', $result->errors()->to_string() );
		$this->assertStringContainsString( Definition_Error_Codes::TEMPLATE_STYLE_INVALID, $result->errors()->to_string() );
	}

	public function test_validate__rejects_unknown_style_prop_in_default_style() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['defaults']['root']['variants'][0]['props']['colr'] = [ '$$type' => 'color', 'value' => '#000000' ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.defaults.root.variants.0.props.colr', Definition_Error_Codes::TEMPLATE_STYLE_INVALID );
	}

	public function test_validate__rejects_unknown_breakpoints_in_default_styles_and_presets() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['defaults']['root']['variants'][0]['meta']['breakpoint'] = 'phone';
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][0]['meta']['breakpoint'] = 'phone';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.defaults.root.variants.0.meta.breakpoint', Definition_Error_Codes::TEMPLATE_STYLE_INVALID );
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options.0.styles.label.variants.0.meta.breakpoint', Definition_Error_Codes::PRESET_STYLE_INVALID );
	}

	public function test_validate__accepts_every_defined_breakpoint_active_or_not() {
		// Arrange.
		$definition = $this->icon_button();
		$root_variant = $definition['style']['defaults']['root']['variants'][0];
		$label_variant = $definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][0];

		foreach ( [ 'widescreen', 'laptop', 'tablet_extra', 'tablet', 'mobile_extra', 'mobile' ] as $breakpoint ) {
			$root_variant['meta']['breakpoint'] = $breakpoint;
			$label_variant['meta']['breakpoint'] = $breakpoint;
			$definition['style']['defaults']['root']['variants'][] = $root_variant;
			$definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][] = $label_variant;
		}

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__accepts_state_variants_in_default_and_preset_styles() {
		// Arrange.
		$definition = $this->icon_button();
		$hover_variant = $definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][0];
		$hover_variant['meta']['state'] = 'hover';
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][] = $hover_variant;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_style_sections_that_are_not_an_array() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'] = 'button';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections', Definition_Error_Codes::STYLE_SECTION_INVALID );
	}

	public function test_validate__rejects_the_replaced_appearance_and_quick_edit_lists() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['appearance'] = [];
		$definition['style']['quick_edit'] = [];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.appearance', Definition_Error_Codes::STYLE_SECTION_INVALID );
		$this->assert_has_error( $result, 'style.quick_edit', Definition_Error_Codes::STYLE_SECTION_INVALID );
	}

	public function test_validate__rejects_a_repeated_section_title() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][] = [
			'section' => 'Button',
			'fields' => [ [ 'label' => 'Gap', 'style_prop' => 'gap', 'targets' => [ 'root' ] ] ],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.1', Definition_Error_Codes::STYLE_SECTION_INVALID );
		$this->assertStringNotContainsString( 'style.sections.0:', $result->errors()->to_string() );
	}

	public function test_validate__rejects_a_quick_edit_label_repeated_in_its_section_only() {
		// Arrange.
		$definition = $this->icon_button();
		$gap = [ 'label' => 'Gap', 'style_prop' => 'gap', 'targets' => [ 'root' ] ];
		$definition['style']['sections'][0]['fields'][] = $gap;
		$definition['style']['sections'][] = [ 'section' => 'Icon', 'fields' => [ $gap ] ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.2.label', Definition_Error_Codes::QUICK_EDIT_INVALID );
		$this->assertStringNotContainsString( 'style.sections.1.fields.0', $result->errors()->to_string() );
	}

	public function test_validate__rejects_sections_without_a_title_or_fields() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][] = [ 'section' => '', 'fields' => [] ];
		$definition['style']['sections'][] = [ 'section' => 'Icon', 'fields' => 'gap' ];
		$definition['style']['sections'][] = 'Icon';
		$definition['style']['sections'][] = [ 'section' => 'Icon', 'fields' => [] ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.1', Definition_Error_Codes::STYLE_SECTION_INVALID );
		$this->assert_has_error( $result, 'style.sections.2', Definition_Error_Codes::STYLE_SECTION_INVALID );
		$this->assert_has_error( $result, 'style.sections.3', Definition_Error_Codes::STYLE_SECTION_INVALID );
		$this->assert_has_error( $result, 'style.sections.4', Definition_Error_Codes::STYLE_SECTION_INVALID );
	}

	public function test_validate__rejects_fields_that_are_neither_a_preset_nor_a_quick_edit() {
		// Arrange.
		$definition = $this->icon_button();
		$preset = $definition['style']['sections'][0]['fields'][0];
		$definition['style']['sections'][] = [
			'section' => 'Icon',
			'fields' => [
				[ 'label' => 'Nothing' ],
				array_merge( $preset, [ 'id' => 'both', 'style_prop' => 'gap', 'targets' => [ 'root' ] ] ),
				'gap',
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.1.fields.0', Definition_Error_Codes::STYLE_FIELD_INVALID );
		$this->assert_has_error( $result, 'style.sections.1.fields.1', Definition_Error_Codes::STYLE_FIELD_INVALID );
		$this->assert_has_error( $result, 'style.sections.1.fields.2', Definition_Error_Codes::STYLE_FIELD_INVALID );
	}

	public function test_validate__rejects_a_preset_id_repeated_in_another_section() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][] = [
			'section' => 'Icon',
			'fields' => [ $definition['style']['sections'][0]['fields'][0] ],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.1.fields.0.id', Definition_Error_Codes::PRESET_STYLE_INVALID );
		$this->assertStringNotContainsString( 'style.sections.0.fields.0.id', $result->errors()->to_string() );
	}

	public function test_validate__rejects_global_class_and_variable_references_in_code_definitions() {
		// Arrange.
		$definition = $this->with_global_references( $this->icon_button() );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.settings.classes', Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
		$this->assert_has_error( $result, 'style.defaults.root.variants.0.props.border-color', Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options.0.styles.label.variants.0.props.color', Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
	}

	public function test_validate__allows_global_references_in_site_definitions() {
		// Arrange.
		$definition = $this->with_global_references( $this->icon_button() );
		$definition['source'] = 'site';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertStringNotContainsString( Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED, $result->errors()->to_string() );
	}

	public function test_validate__rejects_targets_to_missing_parts_and_props() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['general'][0]['fields'][0]['target'] = [ 'part' => 'missing', 'prop' => 'paragraph' ];
		$definition['general'][0]['fields'][1]['target']['prop'] = 'not_a_prop';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.fields.0.target.part', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assert_has_error( $result, 'general.0.fields.1.target.prop', Definition_Error_Codes::TARGET_PROP_NOT_FOUND );
	}

	public function test_validate__rejects_fields_targeting_the_root() {
		// Arrange.
		$definition = $this->icon_button();
		$root_link = [ 'label' => 'Link', 'target' => [ 'part' => 'root', 'prop' => 'link' ] ];
		$definition['general'][0]['fields'][] = $root_link;
		$definition['general'][0]['fields'][] = [ 'label' => 'Button', 'fields' => [ $root_link ] ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.fields.2.target.part', Definition_Error_Codes::TARGET_PART_IS_ROOT );
		$this->assert_has_error( $result, 'general.0.fields.3.fields.0.target.part', Definition_Error_Codes::TARGET_PART_IS_ROOT );
	}

	public function test_validate__rejects_groups_nested_in_a_group_or_a_repeater() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$nested_group = [
			'label' => 'Advanced',
			'fields' => [ [ 'label' => 'Link', 'target' => [ 'part' => 'button', 'prop' => 'link' ] ] ],
		];
		$definition['general'][0]['fields'][3]['fields'][] = $nested_group;
		$definition['general'][1]['item_fields'][] = $nested_group;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.fields.3.fields.2', Definition_Error_Codes::DEFINITION_INVALID );
		$this->assert_has_error( $result, 'general.1.item_fields.1', Definition_Error_Codes::DEFINITION_INVALID );
	}

	public function test_validate__rejects_top_level_keys_the_schema_does_not_define() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['repeaters'] = [ [ 'id' => 'items', 'container' => 'list', 'item' => 'item' ] ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'repeaters', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
	}

	public function test_validate__rejects_a_repeater_shaped_entry_inside_a_section() {
		// Arrange.
		$definition = $this->icon_button();
		$field = $definition['general'][0]['fields'][0];
		$definition['general'][0]['fields'][] = [
			'type' => 'repeater',
			'container' => 'list',
			'item' => 'item',
			'fields' => [ $field ],
		];
		$index = array_key_last( $definition['general'][0]['fields'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$path = "general.0.fields.{$index}";

		$this->assert_has_error( $result, "{$path}.type", Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, "{$path}.container", Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, "{$path}.item", Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, "{$path}.label", Definition_Error_Codes::DEFINITION_INVALID );
	}

	public function test_validate__rejects_a_group_named_with_group_instead_of_label() {
		// Arrange.
		$definition = $this->icon_button();
		$field = $definition['general'][0]['fields'][0];
		$definition['general'][0]['fields'][] = [ 'group' => 'Primary button', 'fields' => [ $field ] ];
		$index = array_key_last( $definition['general'][0]['fields'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, "general.0.fields.{$index}.group", Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, "general.0.fields.{$index}.label", Definition_Error_Codes::DEFINITION_INVALID );
	}

	public function test_validate__rejects_a_general_section_without_a_title() {
		// Arrange.
		$definition = $this->icon_button();
		unset( $definition['general'][0]['section'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.section', Definition_Error_Codes::DEFINITION_INVALID );
	}

	public function test_validate__rejects_unknown_keys_on_sections_fields_and_repeaters() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][0]['hint'] = 'Content';
		$definition['general'][0]['fields'][0]['help'] = 'Text';
		$definition['general'][1]['fields'] = [];
		$definition['general'][1]['item_fields'][0]['help'] = 'Text';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.hint', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'general.0.fields.0.help', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'general.1.fields', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'general.1.item_fields.0.help', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
	}

	public function test_validate__rejects_a_removable_repeater_item_part() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][1]['list_fields'][] = [
			'label' => 'All items',
			'target' => [ 'part' => 'feature_text', 'prop' => 'paragraph' ],
			'removable' => [ 'part' => 'feature' ],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.1.list_fields.1.removable', Definition_Error_Codes::REMOVABLE_PART_INVALID );
	}

	public function test_validate__rejects_removable_root_and_missing_removable_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['general'][0]['fields'][] = [
			'label' => 'Content',
			'removable' => [ 'part' => 'root' ],
			'fields' => [ [ 'label' => 'Text', 'target' => [ 'part' => 'label', 'prop' => 'paragraph' ] ] ],
		];
		$definition['general'][0]['fields'][0]['removable'] = [ 'part' => 'missing' ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.fields.2.removable', Definition_Error_Codes::REMOVABLE_PART_INVALID );
		$this->assert_has_error( $result, 'general.0.fields.0.removable', Definition_Error_Codes::REMOVABLE_PART_INVALID );
	}

	public function test_validate__accepts_a_removed_part_that_a_field_can_add() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['removed'] = true;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_a_removed_part_that_no_field_can_add() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][1]['removed'] = true;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.1.removed', Definition_Error_Codes::REMOVED_PART_INVALID );
	}

	public function test_validate__rejects_removed_on_the_root_and_values_other_than_true() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['removed'] = true;
		$definition['template']['elements'][0]['removed'] = 'yes';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.removed', Definition_Error_Codes::REMOVED_PART_INVALID );
		$this->assert_has_error( $result, 'template.elements.0.removed', Definition_Error_Codes::REMOVED_PART_INVALID );
	}

	public function test_validate__accepts_a_removed_slot_with_its_slot_field() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['template']['elements'][1]['removed'] = true;
		$definition['general'] = [
			[
				'section' => 'Content',
				'fields' => [
					[
						'label' => 'Slot',
						'target' => [ 'part' => 'content' ],
						'removable' => true,
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_invalid_preset_option_styles() {
		// Arrange.
		$definition = $this->icon_button();
		$label_props_path = 'style.sections.0.fields.0.options.1.styles.label.variants.0.props';
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['missing'] = $definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label'];
		$definition['style']['sections'][0]['fields'][0]['options'][1]['styles']['label']['variants'][0]['props']['not-a-css-prop'] = [ '$$type' => 'string', 'value' => 'x' ];
		$definition['style']['sections'][0]['fields'][0]['options'][1]['styles']['label']['variants'][0]['props']['color'] = [ '$$type' => 'size', 'value' => 1 ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options.0.styles.missing', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assert_has_error( $result, "{$label_props_path}.not-a-css-prop", Definition_Error_Codes::PRESET_STYLE_INVALID );
		$this->assertStringContainsString( 'style.sections.0.fields.0.options.1.styles.label.variants[0].color', $result->errors()->to_string() );
	}

	public function test_validate__rejects_preset_option_without_styles() {
		// Arrange.
		$definition = $this->icon_button();
		unset( $definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options.0.styles', Definition_Error_Codes::PRESET_STYLE_INVALID );
	}

	public function test_validate__accepts_a_preset_option_with_empty_styles() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] = [];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	public function test_validate__rejects_more_presets_than_the_limit_across_sections() {
		// Arrange.
		$definition = $this->icon_button();
		$preset = $definition['style']['sections'][0]['fields'][0];
		$definition['style']['sections'][1] = [
			'section' => 'More',
			'fields' => [],
		];

		for ( $index = 1; $index <= Style_Preset_Rules::MAX_PRESETS; $index++ ) {
			$definition['style']['sections'][ $index % 2 ]['fields'][] = array_merge( $preset, [ 'id' => "style_{$index}" ] );
		}

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections', Definition_Error_Codes::PRESETS_LIMIT_EXCEEDED );
	}

	public function test_validate__accepts_presets_and_options_at_the_limits() {
		// Arrange.
		$definition = $this->icon_button();
		$preset = $definition['style']['sections'][0]['fields'][0];
		$option = $preset['options'][0];
		$preset['options'] = [];

		for ( $index = 1; $index <= Style_Preset_Rules::MAX_OPTIONS_PER_PRESET; $index++ ) {
			$preset['options'][] = array_merge( $option, [ 'id' => "option_{$index}" ] );
		}

		$preset['default'] = 'option_1';
		$definition['style']['sections'][0]['fields'] = [];

		for ( $index = 1; $index <= Style_Preset_Rules::MAX_PRESETS; $index++ ) {
			$definition['style']['sections'][0]['fields'][] = array_merge( $preset, [ 'id' => "style_{$index}" ] );
		}

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	public function test_validate__rejects_a_preset_with_more_options_than_the_limit() {
		// Arrange.
		$definition = $this->icon_button();
		$option = $definition['style']['sections'][0]['fields'][0]['options'][0];

		for ( $index = 1; $index <= Style_Preset_Rules::MAX_OPTIONS_PER_PRESET; $index++ ) {
			$definition['style']['sections'][0]['fields'][0]['options'][] = array_merge( $option, [ 'id' => "option_{$index}" ] );
		}

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options', Definition_Error_Codes::PRESET_OPTIONS_LIMIT_EXCEEDED );
	}

	public function test_validate__rejects_missing_or_unknown_preset_default() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][1] = $definition['style']['sections'][0]['fields'][0];
		$definition['style']['sections'][0]['fields'][1]['id'] = 'second_style';
		$definition['style']['sections'][0]['fields'][0]['default'] = 'missing';
		unset( $definition['style']['sections'][0]['fields'][1]['default'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.0.default', Definition_Error_Codes::PRESET_DEFAULT_INVALID );
		$this->assert_has_error( $result, 'style.sections.0.fields.1.default', Definition_Error_Codes::PRESET_DEFAULT_INVALID );
	}

	public function test_validate__rejects_preset_and_option_ids_that_cannot_be_class_names_or_repeat() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][1] = $definition['style']['sections'][0]['fields'][0];
		$definition['style']['sections'][0]['fields'][0]['options'][1]['id'] = 'filled';
		$definition['style']['sections'][0]['fields'][1]['options'][0]['id'] = 'Not-Valid';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.0.fields.0.options.1.id', Definition_Error_Codes::PRESET_STYLE_INVALID );
		$this->assert_has_error( $result, 'style.sections.0.fields.1.id', Definition_Error_Codes::PRESET_STYLE_INVALID );
		$this->assert_has_error( $result, 'style.sections.0.fields.1.options.0.id', Definition_Error_Codes::PRESET_STYLE_INVALID );
	}

	public function test_validate__rejects_invalid_quick_edit() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][] = [
			'section' => 'Layout',
			'fields' => [
				[ 'label' => 'Bad prop', 'style_prop' => 'not-a-css-prop', 'targets' => [ 'root' ] ],
				[ 'label' => 'Bad target', 'style_prop' => 'gap', 'targets' => [ 'root', 'missing' ] ],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'style.sections.1.fields.0', Definition_Error_Codes::QUICK_EDIT_INVALID );
		$this->assert_has_error( $result, 'style.sections.1.fields.1.targets.1', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
	}

	public function test_validate__repeater_items_share_parts_but_must_share_their_shape() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		array_pop( $definition['template']['elements'][3]['elements'][1]['elements'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			'template.elements.3.elements.1: ' . Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH,
			$result->errors()->to_string()
		);
	}

	public function test_validate__rejects_repeater_with_missing_container() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][1]['container'] = 'missing';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.1.container', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
	}

	public function test_validate__rejects_repeater_keys_that_are_not_strings_before_other_rules() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][1]['repeater'] = 1;
		$definition['general'][1]['container'] = [ 'features' ];
		unset( $definition['general'][1]['item'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			implode( ', ', [
				'general.1.repeater: ' . Definition_Error_Codes::DEFINITION_INVALID,
				'general.1.container: ' . Definition_Error_Codes::DEFINITION_INVALID,
				'general.1.item: ' . Definition_Error_Codes::DEFINITION_INVALID,
			] ),
			$result->errors()->to_string()
		);
	}

	public function test_validate__accepts_a_prototype_with_the_items_shape() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][1]['prototype'] = $this->pricing_card_feature();

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__a_prototype_alone_provides_the_item_parts() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['template']['elements'][3]['elements'] = [];
		$definition['general'][1]['min'] = 0;
		$definition['general'][1]['prototype'] = $this->pricing_card_feature();

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_invalid_prototypes() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$wrong_root = $this->pricing_card_feature();
		$wrong_root['part'] = 'not_feature';
		$wrong_shape = $this->pricing_card_feature();
		array_pop( $wrong_shape['elements'] );
		$with_styles = $this->pricing_card_feature();
		$with_styles['styles'] = [];

		// Act.
		$results = array_map( function ( array $prototype ) use ( $definition ) {
			$definition['general'][1]['prototype'] = $prototype;

			return $this->validator->validate( $definition );
		}, [ $wrong_root, $wrong_shape, $with_styles ] );

		// Assert.
		$this->assert_has_error( $results[0], 'general.1.prototype', Definition_Error_Codes::REPEATER_PROTOTYPE_INVALID );
		$this->assert_has_error( $results[1], 'general.1.prototype', Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH );
		$this->assert_has_error( $results[2], 'general.1.prototype.styles', Definition_Error_Codes::TEMPLATE_STYLE_INVALID );
	}

	public function test_validate__rejects_a_repeater_without_items_or_prototype() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['template']['elements'][3]['elements'] = [];
		$definition['general'][1]['min'] = 0;
		$definition['general'][1]['item_fields'] = [];
		$definition['general'][1]['list_fields'] = [];
		unset( $definition['general'][1]['item_label'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.1.item', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
	}

	public function test_validate__rejects_a_repeater_whose_item_part_exists_only_outside_its_container() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['template']['elements'][3]['elements'] = [];
		$definition['template']['elements'][] = [ 'elType' => 'e-flexbox', 'part' => 'feature' ];
		$definition['general'][1]['min'] = 0;
		$definition['general'][1]['item_fields'] = [];
		$definition['general'][1]['list_fields'] = [];
		unset( $definition['general'][1]['item_label'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			'general.1.prototype: ' . Definition_Error_Codes::REPEATER_PROTOTYPE_INVALID,
			$result->errors()->to_string()
		);
	}

	public function test_validate__rejects_invalid_item_ranges() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$ranges = [
			[ 'min' => -1, 'max' => 10 ],
			[ 'min' => 3, 'max' => 2 ],
			[ 'min' => 3, 'max' => 10 ],
			[ 'min' => 0, 'max' => 1 ],
		];

		// Act.
		$results = array_map( function ( array $range ) use ( $definition ) {
			$definition['general'][1] = array_merge( $definition['general'][1], $range );

			return $this->validator->validate( $definition );
		}, $ranges );

		// Assert.
		$this->assert_has_error( $results[0], 'general.1.min', Definition_Error_Codes::REPEATER_RANGE_INVALID );
		$this->assert_has_error( $results[1], 'general.1.max', Definition_Error_Codes::REPEATER_RANGE_INVALID );
		$this->assert_has_error( $results[2], 'general.1', Definition_Error_Codes::REPEATER_RANGE_INVALID );
		$this->assert_has_error( $results[3], 'general.1', Definition_Error_Codes::REPEATER_RANGE_INVALID );
	}

	public function test_validate__rejects_duplicate_repeater_ids_and_containers() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][] = $definition['general'][1];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.2.repeater', Definition_Error_Codes::REPEATER_DUPLICATE );
		$this->assert_has_error( $result, 'general.2.container', Definition_Error_Codes::REPEATER_DUPLICATE );
	}

	public function test_validate__accepts_a_repeater_that_follows_another() {
		// Act.
		$result = $this->validator->validate( $this->tabs_definition() );

		// Assert.
		$this->assertTrue( $result->is_valid(), wp_json_encode( $result->errors()->all() ) );
	}

	public function test_validate__rejects_invalid_followers() {
		// Arrange.
		$unknown = $this->tabs_definition();
		$unknown['general'][1]['follows'] = 'missing';
		$itself = $this->tabs_definition();
		$itself['general'][1]['follows'] = 'panels';
		$chained = $this->tabs_definition();
		$chained['general'][0]['follows'] = 'panels';
		$limited = $this->tabs_definition();
		$limited['general'][1]['max'] = 3;
		$unequal = $this->tabs_definition();
		array_pop( $unequal['template']['elements'][1]['elements'] );

		// Act & Assert.
		$code = Definition_Error_Codes::REPEATER_FOLLOWS_INVALID;
		$this->assert_has_error( $this->validator->validate( $unknown ), 'general.1.follows', $code );
		$this->assert_has_error( $this->validator->validate( $itself ), 'general.1.follows', $code );
		$this->assert_has_error( $this->validator->validate( $chained ), 'general.1.follows', $code );
		$this->assert_has_error( $this->validator->validate( $limited ), 'general.1.max', $code );
		$this->assert_has_error( $this->validator->validate( $unequal ), 'general.1', $code );
	}

	private function tabs_definition(): array {
		return array_merge( Closed_Structure_Factory::tabs_definition(), [ 'source' => 'code' ] );
	}

	public function test_validate__rejects_a_nested_repeater() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][] = [
			'repeater' => 'icons',
			'label' => 'Icons',
			'item' => 'feature_icon',
			'container' => 'feature',
			'item_fields' => [],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.3.elements.0.part', Definition_Error_Codes::REPEATER_NESTED );
	}

	public function test_validate__rejects_repeater_fields_outside_the_item() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['general'][1]['item_fields'][] = [
			'label' => 'Title',
			'target' => [
				'part' => 'title',
				'prop' => 'title',
			],
		];
		$definition['general'][1]['item_label'] = [
			'part' => 'price',
			'prop' => 'paragraph',
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.1.item_fields.1.target.part', Definition_Error_Codes::REPEATER_FIELD_OUTSIDE_ITEM );
		$this->assert_has_error( $result, 'general.1.item_label.part', Definition_Error_Codes::REPEATER_FIELD_OUTSIDE_ITEM );
	}

	public function test_validate__accepts_a_slot_with_regular_content() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__accepts_a_slot_field_without_a_prop() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['general'] = [
			[
				'section' => 'Content',
				'fields' => [
					[
						'label' => 'Slot',
						'target' => [ 'part' => 'content' ],
						'removable' => true,
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__requires_a_prop_for_a_field_on_a_regular_part() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['general'] = [
			[
				'section' => 'Content',
				'fields' => [
					[
						'label' => 'Title',
						'target' => [ 'part' => 'title' ],
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'general.0.fields.0.target.prop', Definition_Error_Codes::TARGET_PROP_NOT_FOUND );
	}

	public function test_validate__accepts_a_slot_field_in_item_fields_only() {
		// Arrange.
		$slot_field = [
			'label' => 'Slot',
			'target' => [ 'part' => 'item_content' ],
		];
		$definition = $this->tabs_like_with_slot();
		$definition['template']['elements'][] = [
			'elType' => 'e-flexbox',
			'part' => 'items',
			'elements' => [
				[
					'elType' => 'e-flexbox',
					'part' => 'item',
					'elements' => [
						[
							'elType' => 'e-flexbox',
							'part' => 'item_content',
							'slot' => true,
						],
					],
				],
			],
		];
		$definition['general'] = [
			[
				'repeater' => 'items',
				'label' => 'Items',
				'item' => 'item',
				'container' => 'items',
				'item_label' => [ 'part' => 'item_content' ],
				'item_fields' => [ $slot_field ],
				'list_fields' => [ $slot_field ],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			[
				[
					'key' => 'general.0.item_label.prop',
					'error' => Definition_Error_Codes::TARGET_PROP_NOT_FOUND,
				],
				[
					'key' => 'general.0.list_fields.0.target.prop',
					'error' => Definition_Error_Codes::TARGET_PROP_NOT_FOUND,
				],
			],
			$result->errors()->all()
		);
	}

	public function test_validate__rejects_repeater_items_and_prototypes_that_differ_in_slots() {
		// Arrange.
		$slot_item = $this->item_with_content( [ 'slot' => true ] );
		$plain_item = $this->item_with_content( [] );
		$definition = $this->tabs_like_with_slot();
		$definition['template']['elements'][] = [
			'elType' => 'e-flexbox',
			'part' => 'items',
			'elements' => [ $slot_item, $slot_item, $plain_item ],
		];
		$definition['general'] = [
			[
				'repeater' => 'items',
				'label' => 'Items',
				'item' => 'item',
				'container' => 'items',
				'item_fields' => [],
				'prototype' => $plain_item,
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			[
				[
					'key' => 'template.elements.2.elements.2',
					'error' => Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH,
				],
				[
					'key' => 'general.0.prototype',
					'error' => Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH,
				],
			],
			$result->errors()->all()
		);
	}

	public function test_validate__rejects_invalid_slots() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['template']['slot'] = true;
		$definition['template']['elements'][0]['slot'] = true;
		$definition['template']['elements'][1]['slot'] = 'yes';
		$definition['template']['elements'][1]['elements'][0]['slot'] = true;

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.slot', Definition_Error_Codes::SLOT_INVALID );
		$this->assert_has_error( $result, 'template.elements.0.slot', Definition_Error_Codes::SLOT_INVALID );
		$this->assert_has_error( $result, 'template.elements.1.slot', Definition_Error_Codes::SLOT_INVALID );
		$this->assert_has_error( $result, 'template.elements.1.elements.0.slot', Definition_Error_Codes::SLOT_INVALID );
	}

	public function test_validate__rejects_parts_below_a_slot() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['template']['elements'][1]['elements'][0]['part'] = 'slot_title';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame(
			'template.elements.1.elements.0.part: ' . Definition_Error_Codes::SLOT_CONTENT_PART,
			$result->errors()->to_string()
		);
	}

	public function test_validate__rejects_nodes_without_a_part() {
		// Arrange.
		$definition = $this->icon_button();
		unset( $definition['template']['part'], $definition['template']['elements'][0]['part'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.part', Definition_Error_Codes::PART_MISSING );
		$this->assert_has_error( $result, 'template.elements.0.part', Definition_Error_Codes::PART_MISSING );
	}

	public function test_validate__rejects_a_repeater_item_node_without_a_part() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		unset( $definition['template']['elements'][3]['elements'][1]['elements'][0]['part'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.3.elements.1.elements.0.part', Definition_Error_Codes::PART_MISSING );
	}

	public function test_validate__keeps_invalid_part_code_for_a_present_but_invalid_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['template']['elements'][0]['part'] = '';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'template.elements.0.part', Definition_Error_Codes::PART_INVALID );
		$this->assertNotContains(
			[
				'key' => 'template.elements.0.part',
				'error' => Definition_Error_Codes::PART_MISSING,
			],
			$result->errors()->all()
		);
	}

	private function item_with_content( array $content_markers ): array {
		return [
			'elType' => 'e-flexbox',
			'part' => 'item',
			'elements' => [
				array_merge( [
					'elType' => 'e-flexbox',
					'part' => 'item_content',
				], $content_markers ),
			],
		];
	}

	private function tabs_like_with_slot(): array {
		return [
			'id' => Composite_Widget_Id::build( 'tabs-like', 'widgets', 'test' ),
			'version' => 1,
			'source' => 'code',
			'title' => 'Tabs like',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'title',
					],
					[
						'elType' => 'e-flexbox',
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[
								'elType' => 'widget',
								'widgetType' => 'e-heading',
							],
						],
					],
				],
			],
			'general' => [],
		];
	}

	private function pricing_card_feature(): array {
		return $this->read_example( 'pricing-card.json' )['template']['elements'][3]['elements'][0];
	}

	private function with_global_references( array $definition ): array {
		$global_color = [
			'$$type' => 'global-color-variable',
			'value' => 'e-gv-123',
		];

		$definition['template']['settings']['classes'] = [
			'$$type' => 'classes',
			'value' => [ 'g-123' ],
		];
		$definition['style']['defaults']['root']['variants'][0]['props']['border-color'] = $global_color;
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles']['label']['variants'][0]['props']['color'] = $global_color;

		return $definition;
	}

	private function assert_has_error( Parse_Result $result, string $path, string $code ): void {
		$this->assertContains(
			[
				'key' => $path,
				'error' => $code,
			],
			$result->errors()->all(),
			$result->errors()->to_string()
		);
	}

	private function with_glow_part( array $definition, array $editor_settings ): array {
		$glow = [
			'elType' => 'e-div-block',
			'part' => 'glow',
		];

		if ( ! empty( $editor_settings ) ) {
			$glow['editor_settings'] = $editor_settings;
		}

		$definition['template']['elements'][] = $glow;

		return $definition;
	}

	private function icon_button(): array {
		return json_decode( file_get_contents( __DIR__ . '/fixtures/icon-button.json' ), true );
	}

	private function read_example( string $file ): array {
		return json_decode( file_get_contents( self::EXAMPLES_DIR . $file ), true );
	}
}
