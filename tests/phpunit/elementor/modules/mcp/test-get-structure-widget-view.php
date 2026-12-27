<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Handlers\Registry_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handlers;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\Mcp\Abilities\Get_Structure_Ability;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Structure_View;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../composite-widgets/fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../composite-widgets/fixtures/composite-widget-id.php';

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Get_Structure_Widget_View extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();

		Plugin::$instance->kits_manager->create_new_kit( 'Widget view', [], true );
	}

	public function test_execute__returns_the_widget_markers() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->given_document_with_widget( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID );

		// Act.
		$result = $this->make_ability_with_widget_styles()->execute( [ 'post_id' => $post_id ] );

		// Assert.
		$root = $result['elements'][0];
		[ $title, $slot ] = $root['elements'];

		$this->assertSame( [
			'id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
			'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
			'values' => [ 'presets' => [ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ] ],
		], $root['widget'] );
		$this->assertSame( 'root', $root['part'] );
		$this->assertSame( 'title', $title['part'] );
		$this->assertArrayNotHasKey( 'slot', $title );
		$this->assertSame( 'content', $slot['part'] );
		$this->assertTrue( $slot['slot'] );
		$this->assertSame( 'slot-child', $slot['elements'][0]['id'] );
	}

	public function test_add_markers__flags_a_repeater_item_root_with_its_repeater() {
		// Arrange.
		$item = [
			'id' => 'item-1',
			'part' => 'item',
		];
		$title = [
			'id' => 'item-1-title',
			'part' => 'item_title',
		];
		$repeater_item_ids = [ 'item-1' => 'items' ];

		// Act.
		$item_view = Widget_Structure_View::add_markers( [ 'id' => 'item-1' ], $item, $repeater_item_ids );
		$title_view = Widget_Structure_View::add_markers( [ 'id' => 'item-1-title' ], $title, $repeater_item_ids );

		// Assert.
		$this->assertSame( 'items', $item_view[ Widget_Structure_View::REPEATER_KEY ] );
		$this->assertArrayNotHasKey( Widget_Structure_View::REPEATER_KEY, $title_view );
	}

	public function test_execute__flags_each_menu_entry_with_its_submenu_state_without_include_content() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'draft' ] )->ID;
		$entry = fn( string $id, array $settings ) => [
			'id' => $id,
			'elType' => 'e-menu-entry',
			'settings' => $settings,
			'elements' => [ [ 'id' => $id . '-item', 'elType' => 'e-menu-item', 'settings' => [], 'elements' => [] ] ],
		];
		$document = Plugin::$instance->documents->get( $post_id, false );
		$document->set_is_built_with_elementor( true );
		$document->save( [ 'elements' => [
			[
				'id' => 'menu',
				'elType' => 'e-menu',
				'settings' => [],
				'elements' => [
					[
						'id' => 'items',
						'elType' => 'e-menu-items',
						'settings' => [],
						'elements' => [
							$entry( 'with-submenu', [ 'submenu' => [ '$$type' => 'boolean', 'value' => true ] ] ),
							$entry( 'without-submenu', [] ),
						],
					],
					[
						'id' => 'toggle',
						'elType' => 'e-menu-toggle',
						'settings' => [],
						'elements' => [
							[ 'id' => 'closed', 'elType' => 'e-menu-toggle-closed', 'settings' => [], 'elements' => [] ],
							[ 'id' => 'open', 'elType' => 'e-menu-toggle-open', 'settings' => [], 'elements' => [] ],
						],
					],
				],
			],
		] ] );

		// Act.
		$result = $this->make_ability()->execute( [ 'post_id' => $post_id ] );

		// Assert.
		[ $with_submenu, $without_submenu ] = $result['elements'][0]['elements'][0]['elements'];

		$this->assertTrue( $with_submenu[ Widget_Structure_View::SUBMENU_KEY ] );
		$this->assertFalse( $without_submenu[ Widget_Structure_View::SUBMENU_KEY ] );
		$this->assertArrayNotHasKey( 'settings', $with_submenu );
		$this->assertArrayNotHasKey( Widget_Structure_View::SUBMENU_KEY, $with_submenu['elements'][0] );
	}

	public function test_execute__returns_the_active_preset_choice_on_the_root() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->given_document_with_widget( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID, 'removed' );

		// Act.
		$result = $this->make_ability_with_widget_styles()->execute( [ 'post_id' => $post_id ] );

		// Assert.
		$this->assertSame(
			[ 'presets' => [ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ] ],
			$result['elements'][0]['widget']['values']
		);
		$this->assertArrayNotHasKey( Widget_Structure_View::WIDGET_STYLES_KEY, $result['elements'][0] );
	}

	public function test_add_markers__shows_the_stored_choice_when_the_definition_isnt_registered() {
		// Arrange.
		$root = [
			'id' => 'widget-root',
			'widget' => [
				'id' => Composite_Widget_Id::build( 'missing', 'widgets', 'test' ),
				'version' => 1,
				'values' => [ 'presets' => [ 'tone' => 'dark' ] ],
			],
		];

		// Act.
		$view = Widget_Structure_View::add_markers( [ 'id' => 'widget-root' ], $root );

		// Assert.
		$this->assertSame( [ 'presets' => [ 'tone' => 'dark' ] ], $view['widget']['values'] );
	}

	public function test_execute__returns_each_part_widget_styles_in_cascade_order_with_a_part_as_element_id() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->given_document_with_widget( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID, Composite_Widgets_Registry_Factory::OTHER_OPTION_ID );
		$ability = $this->make_ability_with_widget_styles();

		// Act.
		$root = $ability->execute( [
			'post_id' => $post_id,
			'element_id' => 'widget-root',
			'include_content' => true,
		] )['elements'][0];
		$title = $ability->execute( [
			'post_id' => $post_id,
			'element_id' => 'widget-title',
			'include_content' => true,
		] )['elements'][0];

		// Assert.
		$this->assertSame( [ 'default', 'preset' ], array_column( $root[ Widget_Structure_View::WIDGET_STYLES_KEY ], 'source' ) );
		$this->assertStringContainsString( 'padding', $root[ Widget_Structure_View::WIDGET_STYLES_KEY ][0]['css'] );
		$this->assertArrayNotHasKey( 'preset', $root[ Widget_Structure_View::WIDGET_STYLES_KEY ][0] );

		$this->assertSame( [
			[
				'source' => 'preset',
				'preset' => Composite_Widgets_Registry_Factory::PRESET_ID,
				'option' => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
			],
		], array_map( fn ( array $layer ) => array_diff_key( $layer, [ 'css' => true ] ), $title[ Widget_Structure_View::WIDGET_STYLES_KEY ] ) );
		$this->assertStringContainsString( Composite_Widgets_Registry_Factory::DARK_COLOR, $title[ Widget_Structure_View::WIDGET_STYLES_KEY ][0]['css'] );
		$this->assertArrayHasKey( 'default_styles', $title );
	}

	public function test_add_widget_styles__leaves_out_layers_without_css() {
		// Arrange.
		$layers = [
			[
				'source' => 'default',
				'variants' => [],
			],
		];

		// Act.
		$view = Widget_Structure_View::add_widget_styles( [ 'id' => 'widget-title' ], $layers );

		// Assert.
		$this->assertSame( [ 'id' => 'widget-title' ], $view );
	}

	/**
	 * @dataProvider site_widget_registration_provider
	 */
	public function test_execute__returns_only_the_root_of_a_site_widget_no_provider_registered( bool $is_registered, bool $is_hidden ) {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->given_document_with_widget( Composite_Widgets_Registry_Factory::SITE_WIDGET_ID );

		if ( $is_registered ) {
			$this->given_a_provider_renders_site_widgets();
		}

		$ability = $is_registered ? $this->make_ability_with_widget_styles() : new Get_Structure_Ability( null, null, Composite_Widgets_Registry_Factory::make_without_site_widgets() );

		// Act.
		$result = $ability->execute( [
			'post_id' => $post_id,
			'element_id' => 'widget-root',
			'include_content' => true,
		] );

		// Assert.
		$root = $result['elements'][0];

		if ( ! $is_hidden ) {
			$this->assertCount( 2, $root['elements'] );
			$this->assertArrayHasKey( 'settings', $root );
			return;
		}

		$this->assertSame( [
			'id' => 'widget-root',
			'elType' => 'e-flexbox',
			'widget' => [
				'id' => Composite_Widgets_Registry_Factory::SITE_WIDGET_ID,
				'unavailable' => 'pro_required',
			],
		], $root );
	}

	public function site_widget_registration_provider(): array {
		return [
			'registered by its provider' => [ true, false ],
			'no provider (Pro missing or deactivated)' => [ false, true ],
		];
	}

	public function test_execute__returns_only_the_root_of_an_unregistered_code_widget() {
		// Arrange.
		$this->act_as_admin();
		$widget_id = Composite_Widget_Id::ACME_PREFIX . 'removed';
		$post_id = $this->given_document_with_widget( $widget_id );

		// Act.
		$root = $this->make_ability_with_widget_styles()->execute( [ 'post_id' => $post_id ] )['elements'][0];

		// Assert.
		$this->assertSame( [
			'id' => $widget_id,
			Widget_Structure_View::UNAVAILABLE_KEY => Widget_Structure_View::UNAVAILABLE_NOT_REGISTERED,
		], $root['widget'] );
		$this->assertArrayNotHasKey( 'elements', $root );
	}

	private function given_a_provider_renders_site_widgets(): void {
		add_action( Composite_Widgets_Module::REGISTER_HANDLERS_HOOK, function ( Widget_Handlers $handlers ) {
			$handlers->register(
				Widget_Definition::GROUP_SITE,
				new Registry_Widget_Handler( fn () => Composite_Widgets_Registry_Factory::make()->all() )
			);
		} );
	}

	private function make_ability(): Get_Structure_Ability {
		return new Get_Structure_Ability();
	}

	public function test_index_widgets__covers_a_root_inside_slot_content_and_skips_an_unregistered_one() {
		// Arrange.
		$elements = [
			[
				'id' => 'outer',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => $this->widget_marker( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID, Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ),
				'elements' => [
					[
						'id' => 'slot',
						'elType' => 'e-flexbox',
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[
								'id' => 'inner',
								'elType' => 'e-flexbox',
								'part' => 'root',
								'widget' => $this->widget_marker( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ),
								'elements' => [
									[
										'id' => 'inner-title',
										'elType' => 'widget',
										'widgetType' => 'e-heading',
										'part' => 'title',
										'elements' => [],
									],
								],
							],
						],
					],
				],
			],
			[
				'id' => 'orphan',
				'elType' => 'e-flexbox',
				'widget' => $this->widget_marker( Composite_Widget_Id::build( 'missing', 'widgets', 'test' ) ),
				'elements' => [],
			],
		];

		// Act.
		$index = Widget_Structure_View::index_widgets( $elements, Composite_Widgets_Registry_Factory::make(), true );

		// Assert.
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$index[ Widget_Structure_View::PRESETS_KEY ]['outer']
		);
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ],
			$index[ Widget_Structure_View::PRESETS_KEY ]['inner']
		);
		$this->assertArrayHasKey( 'inner-title', $index[ Widget_Structure_View::STYLES_KEY ] );
		$this->assertArrayNotHasKey( 'orphan', $index[ Widget_Structure_View::PRESETS_KEY ] );
	}

	private function widget_marker( string $widget_id, ?string $tone = null ): array {
		$marker = [
			'id' => $widget_id,
			'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
		];

		if ( null !== $tone ) {
			$marker['values'] = [ 'presets' => [ Composite_Widgets_Registry_Factory::PRESET_ID => $tone ] ];
		}

		return $marker;
	}

	private function make_ability_with_widget_styles(): Get_Structure_Ability {
		return new Get_Structure_Ability( null, null, Composite_Widgets_Registry_Factory::make() );
	}

	private function given_document_with_widget( string $widget_id, ?string $tone = null ): int {
		$post_id = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'draft' ] )->ID;
		$widget_marker = [
			'id' => $widget_id,
			'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
		];

		if ( null !== $tone ) {
			$widget_marker['values'] = [ 'presets' => [ Composite_Widgets_Registry_Factory::PRESET_ID => $tone ] ];
		}

		$elements = [
			[
				'id' => 'widget-root',
				'elType' => 'e-flexbox',
				'settings' => [],
				'part' => 'root',
				'widget' => $widget_marker,
				'elements' => [
					[
						'id' => 'widget-title',
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'settings' => [],
						'part' => 'title',
						'isLocked' => true,
						'elements' => [],
					],
					[
						'id' => 'widget-slot',
						'elType' => 'e-flexbox',
						'settings' => [],
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[
								'id' => 'slot-child',
								'elType' => 'widget',
								'widgetType' => 'e-heading',
								'settings' => [],
								'elements' => [],
							],
						],
					],
				],
			],
		];

		$document = Plugin::$instance->documents->get( $post_id, false );
		$document->set_is_built_with_elementor( true );
		$document->save( [ 'elements' => $elements ] );

		return $post_id;
	}
}
