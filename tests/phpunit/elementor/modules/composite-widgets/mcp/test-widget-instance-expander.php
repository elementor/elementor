<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Preset_Choice;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Modules\Mcp\Abilities\Build_Composition_Ability;
use Elementor\Modules\Mcp\Abilities\Utils\Composition_Compiler;
use Elementor\Modules\Mcp\Utils\Pro_Features_Discovery;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/closed-structure-factory.php';
require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Widget_Instance_Expander extends Elementor_Test_Base {
	const ANIMATED_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'animated-card';
	const STORED_INTERACTION_ID = '12-abc-1';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		$this->registry = Composite_Widgets_Registry_Factory::make();
	}

	public function tearDown(): void {
		remove_all_filters( Module::CAN_INSERT_FILTER );

		parent::tearDown();
	}

	public function test_execute__inserts_a_widget_instance_with_part_settings_and_styles() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="card"/></e-flexbox>',
			'element_config' => [
				'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ],
				'card.title' => [ 'title' => 'Hello widget' ],
			],
			'style' => [
				'card' => 'margin-top: 10px;',
				'card.title' => 'color: #ff0000;',
			],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertArrayNotHasKey( 'warnings', $result );

		$root = $this->get_saved_elements( $post_id )[0]['elements'][0];
		[ $title, $slot ] = $root['elements'];

		$this->assertSame( [
			'id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
			'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
			'values' => [
				'presets' => [ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ],
			],
		], $root[ Widget_Markers::WIDGET_KEY ] );
		$this->assertSame( 'root', $root[ Widget_Markers::PART_KEY ] );
		$this->assertArrayNotHasKey( 'title', $root['editor_settings'] ?? [], 'The root shows the widget title, not the configuration-id' );
		$this->assertStringContainsString( 'id="' . $root['id'] . '"', $result['resolved_xml'] );

		$this->assertSame( 'title', $title[ Widget_Markers::PART_KEY ] );
		$this->assertArrayNotHasKey( Widget_Instance_Factory::LOCKED_KEY, $title );
		$this->assertStringContainsString( 'Hello widget', wp_json_encode( $title['settings']['title'] ) );
		$this->assertSame( [ 'color' ], $this->get_local_style_prop_names( $title ) );

		$this->assertTrue( $slot[ Widget_Markers::SLOT_KEY ] );

		$this->assertCount( 1, $root['styles'] );
		$this->assertSame( [ 'margin' ], $this->get_local_style_prop_names( $root ) );
	}

	/**
	 * @dataProvider invalid_instances_provider
	 */
	public function test_execute__rejects_an_invalid_widget_instance( array $card_config, string $expected_message ) {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="card"/>',
			'element_config' => [ 'card' => $card_config ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result->get_error_code() );
		$this->assertStringContainsString( '[card]', $result->get_error_message() );
		$this->assertStringContainsString( $expected_message, $result->get_error_message() );
		$this->assertSame( [], $this->get_saved_elements( $post_id ) );
	}

	public function invalid_instances_provider(): array {
		return [
			'missing widget id' => [ [], 'widget_id' ],
			'unknown widget' => [ [ 'widget_id' => Composite_Widget_Id::build( 'missing', 'widgets', 'test' ) ], 'Unknown widget' ],
			'archived site widget' => [ [ 'widget_id' => Composite_Widgets_Registry_Factory::ARCHIVED_SITE_WIDGET_ID ], 'archived' ],
		];
	}

	/**
	 * @dataProvider site_widget_insert_provider
	 */
	public function test_execute__skips_a_site_widget_that_cant_be_inserted( bool $has_provider, ?bool $provider_answer, bool $is_inserted ) {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$this->given_provider( $has_provider, $provider_answer );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="promo"/><e-heading configuration-id="heading"/></e-flexbox>',
			'element_config' => [ 'promo' => [ 'widget_id' => Composite_Widgets_Registry_Factory::SITE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );

		$children = $this->get_saved_elements( $post_id )[0]['elements'];
		$expected_children = $is_inserted ? [ Composite_Widgets_Registry_Factory::SITE_WIDGET_ID, 'heading' ] : [ 'heading' ];
		$child_labels = array_map(
			fn ( array $child ) => $child[ Widget_Markers::WIDGET_KEY ]['id'] ?? $child['editor_settings']['title'] ?? null,
			$children
		);
		$this->assertSame( $expected_children, $child_labels );
		$this->assertSame( $is_inserted, empty( $result['pro_features_discovery'] ) );
	}

	public function site_widget_insert_provider(): array {
		return [
			'provider, no answer' => [ true, null, true ],
			'provider allows' => [ true, true, true ],
			'provider refuses' => [ true, false, false ],
			'no provider (Pro missing or deactivated)' => [ false, null, false ],
		];
	}

	public function test_execute__skips_a_code_widget_its_provider_refuses() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		add_filter( Module::CAN_INSERT_FILTER, fn ( $allowed, array $definition ) => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID === $definition['id'] ? false : $allowed, 10, 2 );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="card"/><e-heading configuration-id="heading"/></e-flexbox>',
			'element_config' => [ 'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertCount( 1, $this->get_saved_elements( $post_id )[0]['elements'] );
		$this->assertEmpty( $result['pro_features_discovery'] ?? [] );
		$this->assertSame( [ Widget_Instance_Expander::NOT_INSERTABLE_WARNING ], array_column( $result['warning_details'], 'code' ) );
	}

	public function test_execute__reports_a_refused_code_widget_alone_without_the_pro_upgrade_path() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		add_filter( Module::CAN_INSERT_FILTER, fn ( $allowed, array $definition ) => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID === $definition['id'] ? false : $allowed, 10, 2 );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="card"/>',
			'element_config' => [ 'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Widget_Instance_Expander::NOT_INSERTABLE_ERROR_CODE, $result->get_error_code() );
		$this->assertStringContainsString( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID, $result->get_error_message() );
	}

	/**
	 * @dataProvider unavailable_site_widget_provider
	 */
	public function test_execute__reports_a_site_widget_alone_as_pro_required( bool $has_provider, ?bool $provider_answer ) {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$this->given_provider( $has_provider, $provider_answer );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="promo"/>',
			'element_config' => [ 'promo' => [ 'widget_id' => Composite_Widgets_Registry_Factory::SITE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Pro_Features_Discovery::ERROR_CODE, $result->get_error_code() );
	}

	public function unavailable_site_widget_provider(): array {
		return [
			'provider refuses' => [ true, false ],
			'no provider (Pro missing or deactivated)' => [ false, null ],
		];
	}

	public function test_execute__rejects_a_configuration_id_that_is_also_a_part_key() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="card"/><e-heading configuration-id="card.title"/></e-flexbox>',
			'element_config' => [ 'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result->get_error_code() );
		$this->assertStringContainsString( '[card.title]', $result->get_error_message() );
	}

	public function test_execute__rejects_a_widget_tag_without_a_configuration_id() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget/></e-flexbox>',
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_missing_configuration_id', $result->get_error_code() );
	}

	public function test_execute__warns_about_keys_that_match_no_part() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="card"/>',
			'element_config' => [ 'card' => [
				'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
				'title' => 'Not a widget setting',
			] ],
			'style' => [ 'card.subtitle' => 'color: red;' ],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertSame(
			[ Widget_Instance_Expander::KEY_IGNORED_WARNING, Widget_Instance_Expander::PART_NOT_FOUND_WARNING ],
			array_column( $result['warning_details'], 'code' )
		);
	}

	public function test_execute__rejects_children_inside_a_widget_tag() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="card"><e-heading configuration-id="extra"/></e-widget>',
			'element_config' => [ 'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_invalid_child_type', $result->get_error_code() );
	}

	public function test_execute__inserts_a_widget_into_another_widget_slot_but_not_into_a_part() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="outer"/>',
			'element_config' => [ 'outer' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );
		[ $title, $slot ] = $this->get_saved_elements( $post_id )[0]['elements'];
		$inner_widget = [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="inner"/>',
			'element_config' => [ 'inner' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		];

		// Act.
		$into_slot = $this->make_ability()->execute( $inner_widget + [ 'parent_id' => $slot['id'] ] );
		$into_part = $this->make_ability()->execute( $inner_widget + [ 'parent_id' => $title['id'] ] );

		// Assert.
		$this->assertIsArray( $into_slot, is_wp_error( $into_slot ) ? $into_slot->get_error_message() : '' );
		$this->assertWPError( $into_part );
		$this->assertSame( Closed_Structure::ERROR_CODE, $into_part->get_error_code() );
	}

	public function test_execute__inserts_a_repeater_widget_and_skips_its_repeated_parts() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="list"/>',
			'element_config' => [
				'list' => [ 'widget_id' => Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID ],
				'list.item_title' => [ 'title' => 'Every item' ],
			],
			'style' => [ 'list.items' => 'gap: 4px;' ],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertSame( [ Widget_Instance_Expander::PART_REPEATED_WARNING ], array_column( $result['warning_details'], 'code' ) );

		$items = $this->get_saved_elements( $post_id )[0]['elements'][0];
		$this->assertSame( 'items', $items[ Widget_Markers::PART_KEY ] );
		$this->assertSame( [ 'item', 'item' ], array_column( $items['elements'], Widget_Markers::PART_KEY ) );
		$this->assertSame( [ 'gap' ], $this->get_local_style_prop_names( $items ) );
	}

	public function test_execute__sets_the_item_count_and_configures_each_item() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="list"/>',
			'element_config' => [
				'list' => [
					'widget_id' => Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID,
					'items' => [ 'items' => 3 ],
				],
				'list.items.0.item_title' => [ 'title' => 'First' ],
				'list.items.2.item_title' => [ 'title' => 'Third' ],
			],
			'style' => [ 'list.items.1.item' => 'gap: 4px;' ],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertEmpty( $result['warning_details'] ?? [] );

		$items = $this->get_saved_elements( $post_id )[0]['elements'][0]['elements'];
		$titles = array_map( fn ( array $item ) => $item['elements'][0]['settings']['title']['value'] ?? null, $items );

		$this->assertSame( [ 'item', 'item', 'item' ], array_column( $items, Widget_Markers::PART_KEY ) );
		$this->assertSame( 'First', $titles[0] );
		$this->assertSame( 'Third', $titles[2] );
		$this->assertSame( [ 'gap' ], $this->get_local_style_prop_names( $items[1] ) );
	}

	public function test_execute__rejects_an_unknown_repeater_or_an_invalid_item_count() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$insert = fn ( array $items ) => $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="list"/>',
			'element_config' => [
				'list' => [
					'widget_id' => Composite_Widgets_Registry_Factory::REPEATER_WIDGET_ID,
					'items' => $items,
				],
			],
		] );

		// Act.
		$unknown = $insert( [ 'missing' => 2 ] );
		$negative = $insert( [ 'items' => -1 ] );

		// Assert.
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $unknown->get_error_code() );
		$this->assertStringContainsString( '"missing"', $unknown->get_error_message() );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $negative->get_error_code() );
		$this->assertStringContainsString( 'items.items', $negative->get_error_message() );
	}

	public function test_execute__sets_the_item_count_of_linked_repeaters_through_the_followed_one() {
		// Arrange.
		$this->act_as_admin();
		$this->registry->register( Closed_Structure_Factory::tabs_definition() );
		$post_id = $this->create_document();
		$insert = fn ( array $items ) => $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="tabs"/>',
			'element_config' => [
				'tabs' => [
					'widget_id' => Closed_Structure_Factory::TABS_WIDGET_ID,
					'items' => $items,
				],
			],
		] );

		// Act.
		$follower_error = $insert( [ 'panels' => 3 ] );
		$insert( [ 'tabs' => 3 ] );

		// Assert.
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $follower_error->get_error_code() );
		$this->assertStringContainsString( 'items.tabs', $follower_error->get_error_message() );

		[ $tab_list, $panel_area ] = $this->get_saved_elements( $post_id )[0]['elements'];
		$this->assertCount( 3, $tab_list['elements'] );
		$this->assertCount( 3, $panel_area['elements'] );
	}

	public function test_execute__stores_the_preset_choice_on_the_widget_root() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->insert_card_with_presets( $post_id, [ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertEmpty( $result['warning_details'] ?? [] );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$this->get_saved_preset_values( $post_id )
		);
	}

	public function test_execute__falls_back_to_the_default_for_an_unknown_option_and_ignores_an_unknown_preset() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->insert_card_with_presets( $post_id, [
			Composite_Widgets_Registry_Factory::PRESET_ID => 'neon',
			'size' => 'large',
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertSame(
			[ Widget_Preset_Choice::OPTION_NOT_FOUND_WARNING, Widget_Preset_Choice::PRESET_NOT_FOUND_WARNING ],
			array_column( $result['warning_details'], 'code' )
		);
		$this->assertStringContainsString( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID, $result['warning_details'][0]['message'] );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ],
			$this->get_saved_preset_values( $post_id )
		);
	}

	public function test_execute__rejects_presets_that_are_not_a_map() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->insert_card_with_presets( $post_id, Composite_Widgets_Registry_Factory::OTHER_OPTION_ID );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result->get_error_code() );
		$this->assertStringContainsString( '"presets"', $result->get_error_message() );
		$this->assertSame( [], $this->get_saved_elements( $post_id ) );
	}

	public function test_execute__gives_two_instances_of_a_widget_their_own_element_and_style_ids() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="first"/><e-widget configuration-id="second"/></e-flexbox>',
			'element_config' => [
				'first' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ],
				'second' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ],
			],
			'style' => [
				'first.title' => 'color: #ff0000;',
				'second.title' => 'color: #0000ff;',
			],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );

		$instances = $this->get_saved_elements( $post_id )[0]['elements'];
		$elements = array_merge( ...array_map( [ $this, 'flatten' ], $instances ) );
		$element_ids = array_column( $elements, 'id' );
		$style_ids = array_merge( ...array_map( fn ( $element ) => array_keys( $element['styles'] ?? [] ), $elements ) );

		$this->assertSame( $element_ids, array_unique( $element_ids ) );
		$this->assertSame( $style_ids, array_unique( $style_ids ) );

		foreach ( $instances as $instance ) {
			$title = $instance['elements'][0];
			$this->assertSame( array_keys( $title['styles'] ), $title['settings']['classes']['value'] );
		}
	}

	public function test_execute__keeps_part_default_interactions_unless_the_call_sets_them() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$definition = Composite_Widgets_Registry_Factory::definition( self::ANIMATED_WIDGET_ID );
		$definition['template']['elements'][0]['interactions'] = [ $this->interaction( 'fade' ) ];
		$this->registry->register( $definition );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="kept"/><e-widget configuration-id="replaced"/></e-flexbox>',
			'element_config' => [
				'kept' => [ 'widget_id' => self::ANIMATED_WIDGET_ID ],
				'replaced' => [ 'widget_id' => self::ANIMATED_WIDGET_ID ],
			],
			'interactions' => [
				'replaced.title' => [ $this->interaction( 'scale' ) ],
			],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );

		$effects = array_map(
			fn ( array $instance ) => $this->get_title_effects( $instance ),
			$this->get_saved_elements( $post_id )[0]['elements']
		);

		$this->assertSame( [ [ 'fade' ], [ 'scale' ] ], $effects );
	}

	public function test_execute__gives_each_copy_its_own_ids_for_a_stored_interaction() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_document();
		$definition = Composite_Widgets_Registry_Factory::definition( self::ANIMATED_WIDGET_ID );
		$definition['template']['elements'][0]['interactions'] = $this->stored_envelope( self::STORED_INTERACTION_ID );
		$this->registry->register( $definition );

		// Act.
		$result = $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="row"><e-widget configuration-id="first"/><e-widget configuration-id="second"/></e-flexbox>',
			'element_config' => [
				'first' => [ 'widget_id' => self::ANIMATED_WIDGET_ID ],
				'second' => [ 'widget_id' => self::ANIMATED_WIDGET_ID ],
			],
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );

		$ids = array_merge( ...array_map(
			fn ( array $instance ) => $this->get_title_interaction_ids( $instance ),
			$this->get_saved_elements( $post_id )[0]['elements']
		) );

		$this->assertCount( 2, $ids );
		$this->assertNotSame( $ids[0], $ids[1] );
		$this->assertNotContains( self::STORED_INTERACTION_ID, $ids );
	}

	public function test_compile__treats_the_widget_tag_as_unknown_without_an_expander() {
		// Act.
		$result = Composition_Compiler::make()->compile( [
			'xml_structure' => '<e-widget configuration-id="card"/>',
			'element_config' => [ 'card' => [ 'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ] ],
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_unknown_type', $result->get_error_code() );
	}

	private function get_title_effects( array $instance ): array {
		return array_map( fn ( array $item ) => $item['value']['animation']['value']['effect']['value'], $this->get_title_items( $instance ) );
	}

	private function get_title_interaction_ids( array $instance ): array {
		return array_map( fn ( array $item ) => $item['value']['interaction_id']['value'] ?? null, $this->get_title_items( $instance ) );
	}

	private function get_title_items( array $instance ): array {
		$interactions = $instance['elements'][0]['interactions'] ?? [];
		$interactions = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		return $interactions['items'] ?? [];
	}

	/**
	 * A stored envelope as a site widget brings it from a page: resolved items that keep their page ids.
	 */
	private function stored_envelope( string $interaction_id ): array {
		$node = [];
		$index = [ 'node' => &$node ];

		( new Interactions_Applier() )->apply( $index, [ 'node' => [ $this->interaction( 'fade' ) ] ] );

		$node['interactions']['items'][0]['value']['interaction_id'] = [
			'$$type' => 'string',
			'value' => $interaction_id,
		];

		return $node['interactions'];
	}

	private function interaction( string $effect ): array {
		$time = fn ( int $milliseconds ) => [
			'size' => $milliseconds,
			'unit' => Size_Constants::UNIT_MILLI_SECOND,
		];

		return [
			'trigger' => 'load',
			'animation' => [
				'effect' => $effect,
				'type' => 'in',
				'timing_config' => [
					'duration' => $time( Presets::DEFAULT_DURATION ),
					'delay' => $time( Presets::DEFAULT_DELAY ),
				],
			],
		];
	}

	private function make_ability(): Build_Composition_Ability {
		return new Build_Composition_Ability(
			null,
			new Closed_Structure( $this->registry ),
			new Widget_Instance_Expander( fn () => $this->registry )
		);
	}

	/**
	 * @param int   $post_id
	 * @param mixed $presets
	 */
	private function insert_card_with_presets( int $post_id, $presets ) {
		return $this->make_ability()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-widget configuration-id="card"/>',
			'element_config' => [
				'card' => [
					'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
					'presets' => $presets,
				],
			],
		] );
	}

	private function get_saved_preset_values( int $post_id ): array {
		return $this->get_saved_elements( $post_id )[0][ Widget_Markers::WIDGET_KEY ]['values']['presets'] ?? [];
	}

	private function given_provider( bool $has_provider, ?bool $answer ): void {
		if ( ! $has_provider ) {
			$this->registry = Composite_Widgets_Registry_Factory::make_without_site_widgets();
		}

		if ( null !== $answer ) {
			add_filter( Module::CAN_INSERT_FILTER, fn () => $answer );
		}
	}

	private function create_document(): int {
		return $this->factory()->create_and_get_custom_post( [ 'post_status' => 'draft' ] )->ID;
	}

	private function get_saved_elements( int $post_id ): array {
		$elements = Plugin::$instance->documents->get( $post_id, false )->get_elements_data();

		return is_array( $elements ) ? $elements : [];
	}

	/**
	 * @return array[] The element and all its descendants.
	 */
	private function flatten( array $element ): array {
		return array_merge( [ $element ], ...array_map( [ $this, 'flatten' ], $element['elements'] ?? [] ) );
	}

	/**
	 * @return string[]
	 */
	private function get_local_style_prop_names( array $element ): array {
		$style = array_values( $element['styles'] ?? [] )[0] ?? [];

		return array_keys( $style['variants'][0]['props'] ?? [] );
	}
}
