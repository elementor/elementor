<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Resolved_Widget_Settings;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Initial_States;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Render_Classes;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Detaches_Booted_Module_Render_Hooks;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';
require_once __DIR__ . '/../fixtures/detaches-booted-module-render-hooks.php';

class Test_Widget_Render_Classes extends Elementor_Test_Base {
	use Detaches_Booted_Module_Render_Hooks;

	const ICON_BUTTON_PATH = __DIR__ . '/../fixtures/icon-button.json';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../../migrations/';
	const LOCAL_CLASS = 'e-label-local';
	const WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'icon-button';
	const ELEMENT_CACHE_TTL_HOURS = '24';
	const ELEMENT_CACHE_SHORTCODE = 'elementor-element';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();

		$this->registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) )
		);
		$this->registry->register( $this->icon_button_fixture() );

		$this->detach_booted_module_render_hooks();
		$rendered_parts = new Rendered_Widget_Parts();
		$rendered_parts->register_hooks();
		$native_widgets = Native_Widgets::make( [] );
		$initial_states = new Initial_States( $native_widgets, new Resolved_Widget_Settings( $native_widgets ) );
		( new Widget_Render_Classes( fn () => $this->registry->all(), $rendered_parts, $initial_states ) )->register_hooks();
	}

	public function tearDown(): void {
		Migrations_Orchestrator::destroy();

		parent::tearDown();
	}

	public function test_render__parts_print_their_widget_classes_before_their_own_classes() {
		// Arrange.
		$root = $this->create_root( [ 'button_style' => 'outline' ] );

		// Act.
		$html = $this->render( $root );

		// Assert.
		$this->assert_parts_print_their_widget_classes( $html );
	}

	public function test_render__parts_keep_their_widget_classes_when_rendered_from_the_element_cache() {
		// Arrange.
		update_option( 'elementor_element_cache_ttl', self::ELEMENT_CACHE_TTL_HOURS );
		$document = self::factory()->create_post();
		$root = $this->create_root( [ 'button_style' => 'outline' ] );
		$placeholder_count = 0;

		add_filter( 'pre_do_shortcode_tag', function ( $output, $tag ) use ( &$placeholder_count ) {
			if ( self::ELEMENT_CACHE_SHORTCODE === $tag ) {
				++$placeholder_count;
			}

			return $output;
		}, 10, 2 );

		// Act.
		ob_start();
		$document->print_elements( [ $root ] );
		$html = ob_get_clean();

		// Assert.
		$this->assertGreaterThan( 0, $placeholder_count );
		$this->assert_parts_print_their_widget_classes( $html );
	}

	public function test_render__elements_outside_a_widget_keep_their_classes() {
		// Arrange.
		$root = $this->create_root( [ 'button_style' => 'outline' ] );
		unset( $root['widget'] );

		// Act.
		$html = $this->render( $root );

		// Assert.
		$this->assertStringNotContainsString( 'e-w-', $html );
		$this->assertStringContainsString( self::LOCAL_CLASS, $html );
	}

	private function assert_parts_print_their_widget_classes( string $html ): void {
		$this->assertMatchesRegularExpression( '/class="[^"]*' . Composite_Widget_Id::TEST_CLASS_PREFIX . 'icon-button__root [^"]*' . Composite_Widget_Id::TEST_CLASS_PREFIX . 'icon-button__root--button_style--outline/', $html );
		$this->assertMatchesRegularExpression(
			'/class="[^"]*' . Composite_Widget_Id::TEST_CLASS_PREFIX . 'icon-button__label--button_style--outline ' . self::LOCAL_CLASS . '/',
			$html
		);
	}

	private function create_root( array $presets ): array {
		return [
			'id' => 'root1',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => self::WIDGET_ID,
				'version' => 1,
				'values' => [ 'presets' => $presets ],
			],
			'settings' => [],
			'elements' => [
				[
					'id' => 'label1',
					'elType' => 'widget',
					'widgetType' => 'e-paragraph',
					'part' => 'label',
					'settings' => [
						'paragraph' => [ '$$type' => 'string', 'value' => 'Click me' ],
						'classes' => [ '$$type' => 'classes', 'value' => [ self::LOCAL_CLASS ] ],
					],
					'elements' => [],
				],
			],
		];
	}

	/**
	 * Under its own id: the module renders the native Icon button's classes for `elementor/core/icon-button` too.
	 */
	private function icon_button_fixture(): array {
		$definition = wp_json_file_decode( self::ICON_BUTTON_PATH, [ 'associative' => true ] );
		$definition['id'] = self::WIDGET_ID;

		return $definition;
	}

	private function render( array $root_data ): string {
		$root = Plugin::$instance->elements_manager->create_element_instance( $root_data );

		ob_start();
		$root->print_element();

		return ob_get_clean();
	}
}
