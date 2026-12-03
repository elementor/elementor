<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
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

	/** @var array<int, string[]> */
	private array $styles_clears = [];

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();
		remove_all_actions( 'elementor/atomic-widgets/styles/register' );
		remove_all_filters( Definitions_Revision::FILTER );
		delete_option( Compiled_Definitions_Cache::OPTION_NAME );
		delete_option( Compiled_Definitions_Cache::STYLES_REVISION_OPTION_NAME );

		$this->styles_clears = [];
		add_action( 'elementor/atomic-widgets/styles/clear', function ( array $path ) {
			$this->styles_clears[] = $path;
		} );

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
		$registrar = new Widget_Styles_Registrar( $this->definitions_cache() );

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
		( new Widget_Styles_Registrar( $this->definitions_cache() ) )->register_hooks();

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

	public function test_register_hooks__rebuilds_the_styles_file_when_the_definitions_revision_moves() {
		// Arrange.
		$styles_manager = $this->createMock( Atomic_Styles_Manager::class );
		( new Widget_Styles_Registrar( $this->definitions_cache() ) )->register_hooks();

		do_action( 'elementor/atomic-widgets/styles/register', $styles_manager, [] );
		$cleared_after_first_request = $this->count_widget_styles_clears();

		// Act.
		do_action( 'elementor/atomic-widgets/styles/register', $styles_manager, [] );
		$cleared_on_same_revision = $this->count_widget_styles_clears();

		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'acme' => '2.0.0' ] );
		do_action( 'elementor/atomic-widgets/styles/register', $styles_manager, [] );

		// Assert.
		$this->assertSame( $cleared_after_first_request, $cleared_on_same_revision );
		$this->assertSame( $cleared_on_same_revision + 1, $this->count_widget_styles_clears() );
	}

	private function definitions_cache(): Compiled_Definitions_Cache {
		return new Compiled_Definitions_Cache( fn () => $this->registry->all() );
	}

	private function count_widget_styles_clears(): int {
		return count( array_filter(
			$this->styles_clears,
			fn ( array $path ) => [ Widget_Styles_Registrar::STYLES_KEY ] === $path
		) );
	}
}
