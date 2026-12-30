<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Handlers\Registry_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handlers;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Site\Legacy_Panel_Widgets;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Modules\EditorExperience\Module as Editor_Experience_Module;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Detaches_Booted_Module_Render_Hooks;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Site_Definition_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/settings-widget-fixture.php';
require_once __DIR__ . '/fixtures/site-definition-fixture.php';
require_once __DIR__ . '/fixtures/composite-widget-id.php';
require_once __DIR__ . '/fixtures/detaches-booted-module-render-hooks.php';

class Test_Module extends Elementor_Test_Base {
	use Detaches_Booted_Module_Render_Hooks;

	const ICON_BUTTON_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';
	const THIRD_PARTY_ID = Composite_Widget_Id::ACME_PREFIX . 'badge';
	const LOCKING_WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'card';
	const UNREGISTERED_WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'removed';

	private string $original_atomic_panel_default;

	public function test_editor_settings__expose_registered_definitions_without_panel_presets() {
		// Arrange.
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [ 'elementsPresets' => [] ] );

		// Assert.
		$icon_button = $settings['compositeWidgets'][ self::ICON_BUTTON_ID ];

		$keys_without_settings = array_values( array_diff( Module::EDITOR_DEFINITION_KEYS, [ Widget_Definition::SETTINGS_KEY, Widget_Definition::INITIAL_STATES_KEY, Widget_Definition::EVENTS_KEY ] ) );

		$this->assertSame(
			array_merge( $keys_without_settings, [ Module::EDITOR_KEYWORDS_KEY, Module::EDITOR_WIDGET_STYLES_KEY, Module::INSERTABLE_KEY, Module::PARTS_EDITABLE_KEY, Module::HAS_FRONTEND_HANDLERS_KEY, Widgets_Definitions_Registry::STAGE_KEY ] ),
			array_keys( $icon_button )
		);
		$this->assertSame( Widgets_Definitions_Registry::STAGE_PUBLISHED, $icon_button[ Widgets_Definitions_Registry::STAGE_KEY ] );
		$this->assertSame( Icon_Button::KEYWORDS, $icon_button[ Module::EDITOR_KEYWORDS_KEY ] );
		$this->assertSame(
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--icon_position--left',
			$icon_button[ Module::EDITOR_WIDGET_STYLES_KEY ]['classes']['presets']['icon_position']['left']['root']
		);
		$this->assertSame( Widget_Definition::SOURCE_CODE, $icon_button['source'] );
		$this->assertTrue( $icon_button[ Module::INSERTABLE_KEY ] );
		$this->assertTrue( $icon_button[ Module::PARTS_EDITABLE_KEY ] );
		$this->assertSame( [], $settings['elementsPresets'] );
	}

	public function test_import_export_experiment__is_registered_when_the_module_loads() {
		// Arrange.
		new Module();

		// Act.
		$feature = Plugin::$instance->experiments->get_features( Module::IMPORT_EXPORT_EXPERIMENT_NAME );

		// Assert.
		$this->assertTrue( $feature['hidden'] );
	}

	public function test_import_export_experiment__is_declared_hidden_and_inactive_by_default() {
		// Act.
		$data = Module::get_import_export_experimental_data();

		// Assert.
		$this->assertSame( Module::IMPORT_EXPORT_EXPERIMENT_NAME, $data['name'] );
		$this->assertTrue( $data['hidden'] );
		$this->assertSame( Experiments_Manager::STATE_INACTIVE, $data['default'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_DEV, $data['release_status'] );
	}

	public function test_native_widgets_filter__registers_a_widget_hooked_after_the_module_is_constructed() {
		// Arrange.
		$module = new Module();
		add_filter( Native_Widgets::NATIVE_WIDGETS_FILTER, fn ( array $classes ) => array_merge( $classes, [ Settings_Widget_Fixture::class, 'Missing_Class' ] ) );

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$definition = $settings['compositeWidgets'][ Settings_Widget_Fixture::ID ];

		$this->assertNotNull( $module->get_registry()->get( Settings_Widget_Fixture::ID ) );
		$this->assertArrayHasKey( Widget_Definition::SETTINGS_KEY, $definition );
		$this->assertTrue( $definition[ Module::HAS_FRONTEND_HANDLERS_KEY ] );
		$this->assertFalse( $settings['compositeWidgets'][ self::ICON_BUTTON_ID ][ Module::HAS_FRONTEND_HANDLERS_KEY ] );
	}

	public function test_native_widgets_filter__changes_the_definitions_revision() {
		// Arrange.
		new Module();
		$revision_without_widget = Definitions_Revision::get();
		add_filter( Native_Widgets::NATIVE_WIDGETS_FILTER, fn () => [ Settings_Widget_Fixture::class ] );
		new Module();

		// Act.
		$revision = Definitions_Revision::get();

		// Assert.
		$this->assertNotSame( $revision_without_widget, $revision );
	}

	public function test_native_widgets_filter__cannot_replace_a_core_widget() {
		// Arrange.
		$replacement = new class() {
			const ID = Test_Module::ICON_BUTTON_ID;

			public static function definition() {}
		};
		add_filter( Native_Widgets::NATIVE_WIDGETS_FILTER, fn () => [ get_class( $replacement ) ] );

		// Act.
		$classes = Native_Widgets::make()->get_classes();

		// Assert.
		$this->assertSame( Icon_Button::class, $classes[ self::ICON_BUTTON_ID ] );
	}

	public function test_editor_settings__give_keywords_to_built_in_widgets_only() {
		// Arrange.
		$this->register_site_widget();
		$this->register_locking_widget();
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$definitions = $settings['compositeWidgets'];

		$this->assertSame( Icon_Button::KEYWORDS, $definitions[ Icon_Button::ID ][ Module::EDITOR_KEYWORDS_KEY ] );
		$this->assertArrayNotHasKey( Module::EDITOR_KEYWORDS_KEY, $definitions[ Site_Definition_Fixture::WIDGET_ID ] );
		$this->assertArrayNotHasKey( Module::EDITOR_KEYWORDS_KEY, $definitions[ self::LOCKING_WIDGET_ID ] );
	}

	public function test_editor_settings__give_each_repeater_its_prototype() {
		// Arrange.
		$pricing_card = json_decode( file_get_contents( __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/pricing-card.json' ), true );
		add_action( Module::REGISTER_HOOK, fn ( Widgets_Definitions_Registry $registry ) => $registry->register( $pricing_card ) );
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$repeater = $settings['compositeWidgets'][ $pricing_card['id'] ]['general'][1];

		$this->assertSame( 'features', $repeater['repeater'] );
		$this->assertSame( $pricing_card['template']['elements'][3]['elements'][0], $repeater['prototype'] );
	}

	public function test_register_hook__adds_third_party_definitions_next_to_core_ones() {
		// Arrange.
		add_action( Module::REGISTER_HOOK, function ( Widgets_Definitions_Registry $registry ) {
			$registry->register(
				Widget_Definition::make( self::THIRD_PARTY_ID )
					->title( 'Badge' )
					->template(
						Element_Builder::make( 'e-flexbox' )
							->part( 'root' )
							->children( [
								Widget_Builder::make( 'e-paragraph' )
									->part( 'text' )
									->settings( [ 'paragraph' => Escaped_Html_Prop_Type::generate( 'New' ) ] )
									->build(),
							] )
							->build()
					)
					->general( [
						[
							'section' => 'Content',
							'fields' => [
								[
									'label' => 'Text',
									'target' => [
										'part' => 'text',
										'prop' => 'paragraph',
									],
								],
							],
						],
					] )
			);
		} );

		$module = new Module();

		// Act.
		$definitions = $module->get_registry()->all();

		// Assert.
		$this->assertSame( [ ...self::get_core_ids(), self::THIRD_PARTY_ID ], array_keys( $definitions ) );
	}

	public function test_get_registry__fires_the_register_hook_once() {
		// Arrange.
		$module = new Module();
		$calls = 0;
		add_action( Module::REGISTER_HOOK, function () use ( &$calls ) {
			$calls++;
		} );

		// Act.
		$module->get_registry();
		$module->get_registry();

		// Assert.
		$this->assertSame( 1, $calls );
	}

	public function test_register_site_hook__registers_site_definitions_before_code_ones() {
		// Arrange.
		$this->register_site_widget();
		$module = new Module();

		// Act.
		$definitions = $module->get_registry()->all();

		// Assert.
		$this->assertSame( Site_Definition_Fixture::WIDGET_ID, array_key_first( $definitions ) );
		$this->assertSame( Widget_Definition::SOURCE_SITE, $definitions[ Site_Definition_Fixture::WIDGET_ID ]['source'] );
	}

	public function test_editor_settings__flag_archived_site_widgets_as_not_insertable() {
		// Arrange.
		$this->register_site_widget( true );
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$definition = $settings['compositeWidgets'][ Site_Definition_Fixture::WIDGET_ID ];
		$this->assertTrue( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] );
		$this->assertFalse( $definition[ Module::INSERTABLE_KEY ] );
	}

	public function test_editor_settings__flag_in_progress_site_widgets_and_keep_them_insertable() {
		// Arrange.
		$this->register_site_widget( false, true );
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$definition = $settings['compositeWidgets'][ Site_Definition_Fixture::WIDGET_ID ];
		$this->assertSame( Widgets_Definitions_Registry::STAGE_IN_PROGRESS, $definition[ Widgets_Definitions_Registry::STAGE_KEY ] );
		$this->assertTrue( $definition[ Module::INSERTABLE_KEY ] );
	}

	/**
	 * @dataProvider provider_answer_provider
	 */
	public function test_editor_settings__flag_site_widgets_insertable_unless_the_provider_refuses( ?bool $provider_answer, bool $is_insertable ) {
		// Arrange.
		$this->given_filter_answer( Module::CAN_INSERT_FILTER, $provider_answer );
		$this->register_site_widget();
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$definition = $settings['compositeWidgets'][ Site_Definition_Fixture::WIDGET_ID ];
		$this->assertSame( Widget_Definition::SOURCE_SITE, $definition['source'] );
		$this->assertSame( $is_insertable, $definition[ Module::INSERTABLE_KEY ] );
	}

	/**
	 * @dataProvider provider_answer_provider
	 */
	public function test_editor_settings__flag_parts_editable_unless_the_provider_refuses( ?bool $provider_answer, bool $is_editable ) {
		// Arrange.
		$this->given_filter_answer( Module::CAN_EDIT_PARTS_FILTER, $provider_answer );
		$this->register_site_widget();
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$this->assertSame( $is_editable, $settings['compositeWidgets'][ Site_Definition_Fixture::WIDGET_ID ][ Module::PARTS_EDITABLE_KEY ] );
	}

	public function provider_answer_provider(): array {
		return [
			'no provider answer' => [ null, true ],
			'provider allows' => [ true, true ],
			'provider refuses' => [ false, false ],
		];
	}

	public function test_can_insert__passes_the_definition_to_the_provider_for_code_widgets_too() {
		// Arrange.
		$asked_ids = [];
		add_filter( Module::CAN_INSERT_FILTER, function ( $allowed, array $definition ) use ( &$asked_ids ) {
			$asked_ids[] = $definition['id'];

			return self::ICON_BUTTON_ID === $definition['id'] ? false : $allowed;
		}, 10, 2 );
		$module = new Module();

		// Act.
		$can_insert = Module::can_insert( $module->get_registry()->get( self::ICON_BUTTON_ID ) );

		// Assert.
		$this->assertFalse( $can_insert );
		$this->assertSame( [ self::ICON_BUTTON_ID ], $asked_ids );
	}

	public function test_can_insert__keeps_archived_definitions_out_whatever_the_provider_says() {
		// Arrange.
		add_filter( Module::CAN_INSERT_FILTER, '__return_true' );

		// Act.
		$can_insert = Module::can_insert( [
			'id' => Site_Definition_Fixture::WIDGET_ID,
			'source' => Widget_Definition::SOURCE_SITE,
			Widgets_Definitions_Registry::ARCHIVED_KEY => true,
		] );

		// Assert.
		$this->assertFalse( $can_insert );
	}

	/**
	 * @dataProvider site_widget_insertable_provider
	 */
	public function test_editor_settings__list_site_widgets_in_the_legacy_panel_disabled_when_not_insertable( bool $is_insertable ) {
		// Arrange.
		$this->given_filter_answer( Module::CAN_INSERT_FILTER, $is_insertable );
		$this->register_site_widget();
		new Module();

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$items = array_column( $settings[ Legacy_Panel_Widgets::SETTINGS_KEY ], null, 'name' );
		$this->assertSame( [ Site_Definition_Fixture::WIDGET_ID, ...self::get_core_ids() ], array_keys( $items ) );
		$this->assertSame( ! $is_insertable, $items[ Site_Definition_Fixture::WIDGET_ID ]['disabled'] );
		$this->assertFalse( $items[ self::ICON_BUTTON_ID ]['disabled'] );
	}

	public function site_widget_insertable_provider(): array {
		return [
			'insertable' => [ true ],
			'not insertable' => [ false ],
		];
	}

	/**
	 * @dataProvider site_widget_render_provider
	 */
	public function test_frontend_render__renders_site_widget_copies_only_when_a_provider_handles_them( bool $is_registered, ?bool $provider_answer, bool $is_copy_rendered ) {
		// Arrange.
		if ( $is_registered ) {
			$this->register_site_widget();
			$this->given_a_provider_renders_site_widgets();
		}

		$this->given_filter_answer( Module::CAN_INSERT_FILTER, $provider_answer );
		$this->given_filter_answer( Module::CAN_EDIT_PARTS_FILTER, $provider_answer );
		$this->detach_booted_module_render_hooks();
		new Module();
		$site_copy = $this->create_element( [
			'id' => 'sitecopy',
			'part' => 'root',
			'widget' => [
				'id' => Site_Definition_Fixture::WIDGET_ID,
				'version' => 1,
			],
			'elements' => [
				[
					'id' => 'sitechild',
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'part' => 'title',
					'settings' => [],
					'elements' => [],
				],
			],
		] );
		$plain = $this->create_element( [ 'id' => 'plainbox' ] );

		// Act.
		$site_copy_html = $this->render( $site_copy );
		$plain_html = $this->render( $plain );

		// Assert.
		$this->assertSame( $is_copy_rendered, false !== strpos( $site_copy_html, 'sitecopy' ) );
		$this->assertSame( $is_copy_rendered, false !== strpos( $site_copy_html, 'sitechild' ) );
		$this->assertStringContainsString( 'plainbox', $plain_html );
	}

	/**
	 * @dataProvider newer_version_definition_provider
	 */
	public function test_frontend_render__renders_copies_of_a_site_widget_saved_by_a_newer_version( array $added ) {
		// Arrange.
		add_action( Module::REGISTER_SITE_HOOK, fn ( Site_Definitions_Registrar $registrar ) => $registrar->register(
			Site_Definition_Fixture::definition() + $added
		) );
		$this->detach_booted_module_render_hooks();
		$module = new Module();
		add_action( Module::REGISTER_HANDLERS_HOOK, fn ( Widget_Handlers $handlers ) => $handlers->register(
			Widget_Definition::GROUP_SITE,
			new Registry_Widget_Handler( fn () => $module->get_registry()->all() )
		) );
		$site_copy = $this->create_element( [
			'id' => 'sitecopy',
			'part' => 'root',
			'widget' => [
				'id' => Site_Definition_Fixture::WIDGET_ID,
				'version' => 1,
			],
		] );

		// Act.
		$html = $this->render( $site_copy );

		// Assert.
		$this->assertStringContainsString( 'sitecopy', $html );
	}

	public function newer_version_definition_provider(): array {
		$variant = [
			'meta' => [
				'breakpoint' => 'desktop',
				'state' => null,
			],
			'props' => [
				'added-by-a-newer-version' => [
					'$$type' => 'string',
					'value' => 'x',
				],
			],
		];

		return [
			'unknown key' => [ [ 'added_by_a_newer_version' => true ] ],
			'unknown style prop' => [ [ 'style' => [ 'defaults' => [ 'root' => [ 'variants' => [ $variant ] ] ] ] ] ],
		];
	}

	public function site_widget_render_provider(): array {
		return [
			'registered, no provider answer' => [ true, null, true ],
			'registered, provider refuses new copies and part edits' => [ true, false, true ],
			'no provider (Pro missing or deactivated)' => [ false, null, false ],
		];
	}

	/**
	 * @dataProvider code_widget_render_provider
	 */
	public function test_frontend_render__renders_code_widget_copies_only_while_registered( string $widget_id, bool $is_copy_rendered ) {
		// Arrange.
		$this->detach_booted_module_render_hooks();
		new Module();
		$copy = $this->create_element( [
			'id' => 'codecopy',
			'part' => 'root',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
		] );

		// Act.
		$html = $this->render( $copy );

		// Assert.
		$this->assertSame( $is_copy_rendered, false !== strpos( $html, 'codecopy' ) );
	}

	public function code_widget_render_provider(): array {
		return [
			'a registered core widget' => [ self::ICON_BUTTON_ID, true ],
			'an unknown core widget' => [ Composite_Widget_Id::build( 'removed' ), false ],
			'an unregistered third-party widget' => [ self::UNREGISTERED_WIDGET_ID, false ],
		];
	}

	public function test_get_registry__finishes_when_the_site_provider_loads_documents_in_edit_mode() {
		// Arrange.
		$document = Plugin::$instance->documents->get( $this->factory()->post->create() );
		Plugin::$instance->editor->set_edit_mode( true );
		add_action( Module::REGISTER_SITE_HOOK, function ( Site_Definitions_Registrar $registrar ) use ( $document ) {
			apply_filters( 'elementor/document/load/data', $this->stale_widget_instances(), $document );

			$registrar->register( Site_Definition_Fixture::definition() );
		} );
		$module = new Module();

		// Act.
		$registry = $module->get_registry();

		// Assert.
		$this->assertNotNull( $registry->get( Site_Definition_Fixture::WIDGET_ID ) );
	}

	public function test_document_load__syncs_widget_locks_in_edit_mode() {
		// Arrange.
		$this->register_locking_widget();
		new Module();
		$document = Plugin::$instance->documents->get( $this->factory()->post->create() );
		Plugin::$instance->editor->set_edit_mode( true );

		// Act.
		$data = apply_filters( 'elementor/document/load/data', $this->stale_widget_instances(), $document );

		// Assert.
		$this->assertTrue( $data[0]['elements'][0]['isLocked'] );
		$this->assertArrayNotHasKey( 'isLocked', $data[1]['elements'][0] );
	}

	public function test_document_load__leaves_locks_alone_outside_the_editor() {
		// Arrange.
		$this->register_locking_widget();
		new Module();
		$document = Plugin::$instance->documents->get( $this->factory()->post->create() );
		Plugin::$instance->editor->set_edit_mode( false );

		// Act.
		$data = apply_filters( 'elementor/document/load/data', $this->stale_widget_instances(), $document );

		// Assert.
		$this->assertSame( $this->stale_widget_instances(), $data );
	}

	public function setUp(): void {
		parent::setUp();

		delete_option( Compiled_Definitions_Cache::OPTION_NAME );
		$this->original_atomic_panel_default = Plugin::$instance->experiments->get_features( Editor_Experience_Module::EXPERIMENT_NAME )['default'];
		Plugin::$instance->experiments->set_feature_default_state( Editor_Experience_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
	}

	public function tearDown(): void {
		Plugin::$instance->experiments->set_feature_default_state( Editor_Experience_Module::EXPERIMENT_NAME, $this->original_atomic_panel_default );
		Plugin::$instance->editor->set_edit_mode( null );
		remove_all_filters( Native_Widgets::NATIVE_WIDGETS_FILTER );
		remove_all_filters( Module::CAN_INSERT_FILTER );
		remove_all_filters( Module::CAN_EDIT_PARTS_FILTER );
		remove_all_actions( Module::REGISTER_HANDLERS_HOOK );

		parent::tearDown();
	}

	private function given_a_provider_renders_site_widgets(): void {
		add_action( Module::REGISTER_HANDLERS_HOOK, function ( Widget_Handlers $handlers ) {
			$handlers->register( Widget_Definition::GROUP_SITE, new Registry_Widget_Handler( fn () => [
				Site_Definition_Fixture::WIDGET_ID => Site_Definition_Fixture::definition(),
			] ) );
		} );
	}

	private function given_filter_answer( string $filter, ?bool $answer ): void {
		if ( null !== $answer ) {
			add_filter( $filter, fn ( bool $default, array $definition ) => Widget_Definition::SOURCE_SITE === $definition['source'] ? $answer : $default, 10, 2 );
		}
	}

	private function create_element( array $data ) {
		return Plugin::$instance->elements_manager->create_element_instance( array_merge( [
			'elType' => 'e-flexbox',
			'settings' => [],
			'elements' => [],
		], $data ) );
	}

	private function render( $element ): string {
		ob_start();
		$element->print_element();

		return (string) ob_get_clean();
	}

	private function register_site_widget( bool $is_archived = false, bool $is_in_progress = false ): void {
		add_action( Module::REGISTER_SITE_HOOK, function ( Site_Definitions_Registrar $registrar ) use ( $is_archived, $is_in_progress ) {
			$registrar->register( Site_Definition_Fixture::definition(), $is_archived, $is_in_progress );
		} );
	}

	private function register_locking_widget(): void {
		add_action( Module::REGISTER_HOOK, function ( Widgets_Definitions_Registry $registry ) {
			$registry->register( [
				'id' => self::LOCKING_WIDGET_ID,
				'version' => 1,
				'title' => 'Card',
				'template' => [
					'elType' => 'e-flexbox',
					'part' => 'root',
					'elements' => [
						[
							'elType' => 'widget',
							'widgetType' => 'e-heading',
							'part' => 'title',
						],
					],
				],
				'general' => [],
			] );
		} );
	}

	private function stale_widget_instances(): array {
		return [
			[
				'id' => 'registered-root',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => [
					'id' => self::LOCKING_WIDGET_ID,
					'version' => 1,
				],
				'elements' => [
					[
						'id' => 'registered-title',
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'title',
					],
				],
			],
			[
				'id' => 'unregistered-root',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => [
					'id' => self::UNREGISTERED_WIDGET_ID,
					'version' => 1,
				],
				'elements' => [
					[
						'id' => 'unregistered-title',
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'title',
						'isLocked' => true,
					],
				],
			],
		];
	}

	/**
	 * @return string[]
	 */
	private static function get_core_ids(): array {
		return array_map( fn ( string $core_definition ) => $core_definition::ID, Module::CORE_DEFINITIONS );
	}
}
