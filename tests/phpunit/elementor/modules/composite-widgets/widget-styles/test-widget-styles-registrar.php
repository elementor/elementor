<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Styles_Registrar;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Styles_Registrar extends Elementor_Test_Base {
	const ICON_BUTTON_PATH = __DIR__ . '/../../../../../../modules/composite-widgets/schema/examples/icon-button.json';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../../migrations/';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();
		remove_all_actions( 'elementor/atomic-widgets/styles/register' );

		$this->registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) )
		);
		$this->registry->register_from_json( self::ICON_BUTTON_PATH );
	}

	public function tearDown(): void {
		Migrations_Orchestrator::destroy();
		remove_all_actions( 'elementor/atomic-widgets/styles/register' );

		parent::tearDown();
	}

	public function test_get_styles__prints_part_defaults_before_preset_options() {
		// Arrange.
		$registrar = new Widget_Styles_Registrar( fn () => $this->registry );

		// Act.
		$styles = $registrar->get_styles();

		// Assert.
		$this->assertSame( [
			'e-w-elementor_icon-button__root',
			'e-w-elementor_icon-button__root--button_style--filled',
			'e-w-elementor_icon-button__label--button_style--filled',
			'e-w-elementor_icon-button__root--button_style--outline',
			'e-w-elementor_icon-button__label--button_style--outline',
		], array_column( $styles, 'id' ) );
		$this->assertSame( 'class', $styles[0]['type'] );
		$this->assertSame( '#111111', $styles[0]['variants'][0]['props']['border-color']['value'] );
	}

	public function test_register_hooks__registers_one_style_key_after_default_styles_and_before_global_classes() {
		// Arrange.
		$styles_manager = $this->createMock( Atomic_Styles_Manager::class );
		( new Widget_Styles_Registrar( fn () => $this->registry ) )->register_hooks();

		// Assert.
		$styles_manager->expects( $this->once() )
			->method( 'register' )
			->with( [ Widget_Styles_Registrar::STYLES_KEY ], $this->isType( 'callable' ) );

		$this->assertSame(
			[ Widget_Styles_Registrar::REGISTER_PRIORITY ],
			array_keys( $GLOBALS['wp_filter']['elementor/atomic-widgets/styles/register']->callbacks )
		);

		// Act.
		do_action( 'elementor/atomic-widgets/styles/register', $styles_manager, [] );
	}
}
