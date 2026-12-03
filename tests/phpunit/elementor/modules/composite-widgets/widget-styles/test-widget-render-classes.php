<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Render_Classes;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Render_Classes extends Elementor_Test_Base {
	const ICON_BUTTON_PATH = __DIR__ . '/../../../../../../modules/composite-widgets/schema/examples/icon-button.json';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../../migrations/';
	const LOCAL_CLASS = 'e-label-local';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();

		$this->registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) )
		);
		$this->registry->register_from_json( self::ICON_BUTTON_PATH );

		( new Widget_Render_Classes( fn () => $this->registry->all() ) )->register_hooks();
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
		$this->assertMatchesRegularExpression( '/class="[^"]*e-w-elementor_icon-button__root [^"]*e-w-elementor_icon-button__root--button_style--outline/', $html );
		$this->assertMatchesRegularExpression(
			'/class="[^"]*e-w-elementor_icon-button__label--button_style--outline ' . self::LOCAL_CLASS . '/',
			$html
		);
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

	private function create_root( array $presets ): array {
		return [
			'id' => 'root1',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => 'elementor/icon-button',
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

	private function render( array $root_data ): string {
		$root = Plugin::$instance->elements_manager->create_element_instance( $root_data );

		ob_start();
		$root->print_element();

		return ob_get_clean();
	}
}
