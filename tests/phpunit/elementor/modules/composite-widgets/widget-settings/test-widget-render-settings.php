<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Resolved_Widget_Settings;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Render_Parts;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Render_Settings;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Scripts;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Detaches_Booted_Module_Render_Hooks;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Handler_Widget_Fixture;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/detaches-booted-module-render-hooks.php';
require_once __DIR__ . '/../fixtures/handler-widget-fixture.php';
require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';

class Test_Widget_Render_Settings extends Elementor_Test_Base {
	use Detaches_Booted_Module_Render_Hooks;

	const HANDLER_SETTINGS_KEY = 'handler_settings';
	const LATE_PRIORITY = 20;

	private Native_Widgets $native_widgets;
	private Widget_Render_Settings $render_settings;

	public function setUp(): void {
		parent::setUp();

		$this->detach_booted_module_render_hooks();
		$this->native_widgets = Native_Widgets::make( [ Settings_Widget_Fixture::class, Handler_Widget_Fixture::class, Icon_Button::class ] );
		$this->render_settings = new Widget_Render_Settings( $this->native_widgets, new Resolved_Widget_Settings( $this->native_widgets ) );
		$this->render_settings->register_hooks();
	}

	public function tearDown(): void {
		remove_all_filters( Widget_Render_Settings::FILTER );
		wp_deregister_script( Settings_Widget_Fixture::SCRIPT_HANDLE );

		parent::tearDown();
	}

	public function test_get_atomic_settings__resolves_the_widget_settings_with_their_defaults() {
		// Arrange.
		$root = $this->make_root( Settings_Widget_Fixture::ID, [ 'message' => String_Prop_Type::generate( 'Done' ) ] );

		// Act.
		$settings = $root->get_atomic_settings();

		// Assert.
		$this->assertSame( [
			'handler' => Settings_Widget_Fixture::ID,
			'values' => [
				'duration' => Settings_Widget_Fixture::DEFAULT_DURATION,
				'message' => 'Done',
			],
		], $settings[ self::HANDLER_SETTINGS_KEY ] );
	}

	public function test_get_atomic_settings__adds_nothing_for_a_widget_without_handlers() {
		// Arrange.
		$root = $this->make_root( Icon_Button::ID );

		// Act.
		$settings = $root->get_atomic_settings();

		// Assert.
		$this->assertArrayNotHasKey( self::HANDLER_SETTINGS_KEY, $settings );
	}

	public function test_render__prints_the_handler_and_its_settings_on_the_root() {
		// Arrange.
		$root = $this->make_root( Settings_Widget_Fixture::ID, [ 'message' => String_Prop_Type::generate( 'Say "hi"' ) ] );

		// Act.
		$html = $this->render( $root );

		// Assert.
		$this->assertSame( Settings_Widget_Fixture::ID, $this->get_attribute( $html, 'data-e-handler' ) );
		$this->assertSame(
			[
				'duration' => Settings_Widget_Fixture::DEFAULT_DURATION,
				'message' => 'Say "hi"',
			],
			json_decode( $this->get_attribute( $html, 'data-e-settings' ), true )
		);
	}

	public function test_render__prints_the_handler_of_a_widget_without_settings() {
		// Arrange.
		$root = $this->make_root( Handler_Widget_Fixture::ID );

		// Act.
		$html = $this->render( $root );

		// Assert.
		$this->assertSame( Handler_Widget_Fixture::ID, $this->get_attribute( $html, 'data-e-handler' ) );
		$this->assertSame( '{}', $this->get_attribute( $html, 'data-e-settings' ) );
	}

	/**
	 * @dataProvider printed_parts_provider
	 */
	public function test_render__names_the_parts_of_widgets_with_handlers_only( string $widget_id, array $expected_parts ) {
		// Arrange.
		$rendered_parts = new Rendered_Widget_Parts();
		$rendered_parts->register_hooks();
		( new Widget_Render_Parts( $this->native_widgets, $rendered_parts ) )->register_hooks();
		$root = $this->make_root( $widget_id, [], [
			[
				'id' => 'label',
				'elType' => 'widget',
				'widgetType' => 'e-heading',
				'part' => 'label',
				'settings' => [],
			],
			[
				'id' => 'slot',
				'elType' => 'e-flexbox',
				'part' => 'content',
				'slot' => true,
				'settings' => [],
				'elements' => [
					[
						'id' => 'slotchild',
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'stray',
						'settings' => [],
					],
				],
			],
		] );

		// Act.
		$html = $this->render( $root );

		// Assert.
		preg_match_all( '/data-e-part="([^"]*)"/', $html, $matches );
		$this->assertSame( $expected_parts, $matches[1] );
	}

	public function printed_parts_provider(): array {
		return [
			'with handlers' => [ Handler_Widget_Fixture::ID, [ 'root', 'label', 'content' ] ],
			'without handlers' => [ Icon_Button::ID, [] ],
		];
	}

	public function test_add_root_script_depends__adds_the_widget_scripts_to_a_rendered_copy() {
		// Arrange.
		$root = $this->make_root( Settings_Widget_Fixture::ID );
		$scripts = new Widget_Scripts( $this->native_widgets );

		// Act.
		$scripts->add_root_script_depends( $root );

		// Assert.
		$this->assertContains( Settings_Widget_Fixture::SCRIPT_HANDLE, $root->get_script_depends() );
	}

	public function test_get_atomic_settings__ignores_filtered_settings_that_are_not_an_array() {
		// Arrange.
		$root = $this->make_root( Settings_Widget_Fixture::ID );
		add_filter( Widget_Render_Settings::FILTER, fn () => 'invalid', self::LATE_PRIORITY );

		// Act.
		$settings = $root->get_atomic_settings();

		// Assert.
		$this->assertArrayNotHasKey( self::HANDLER_SETTINGS_KEY, $settings );
	}

	public function test_add_root_script_depends__ignores_an_invalid_marker() {
		// Arrange.
		$root = $this->make_root( 'Not A Widget Id' );
		$scripts = new Widget_Scripts( $this->native_widgets );

		// Act.
		$scripts->add_root_script_depends( $root );

		// Assert.
		$this->assertNotContains( Settings_Widget_Fixture::SCRIPT_HANDLE, $root->get_script_depends() );
	}

	public function test_add_root_script_depends__ignores_widgets_without_handlers() {
		// Arrange.
		$root = $this->make_root( Icon_Button::ID );
		$scripts = new Widget_Scripts( $this->native_widgets );

		// Act.
		$scripts->add_root_script_depends( $root );

		// Assert.
		$this->assertNotContains( Settings_Widget_Fixture::SCRIPT_HANDLE, $root->get_script_depends() );
	}

	public function test_enqueue_all_scripts__enqueues_every_core_widget_handler() {
		// Arrange.
		$scripts = new Widget_Scripts( $this->native_widgets );
		$this->native_widgets->register_frontend_handlers();

		// Act.
		$scripts->enqueue_all_scripts();

		// Assert.
		$this->assertTrue( wp_script_is( Settings_Widget_Fixture::SCRIPT_HANDLE, 'enqueued' ) );
	}

	private function get_attribute( string $html, string $name ): ?string {
		return preg_match( '/' . preg_quote( $name, '/' ) . '="([^"]*)"/', $html, $matches )
			? html_entity_decode( $matches[1], ENT_QUOTES | ENT_HTML5 )
			: null;
	}

	private function render( Element_Base $element ): string {
		ob_start();
		$element->print_element();

		return (string) ob_get_clean();
	}

	private function make_root( string $widget_id, array $config = [], array $elements = [] ): Element_Base {
		$marker = [
			'id' => $widget_id,
			'version' => 1,
		];

		if ( ! empty( $config ) ) {
			$marker[ Widget_Markers::CONFIG_KEY ] = $config;
		}

		return Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'root',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => $marker,
			'settings' => [],
			'elements' => $elements,
		] );
	}
}
