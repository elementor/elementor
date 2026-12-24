<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Post_Widget_Ids;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Styles_Registrar;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Widget_Styles_Registrar extends Elementor_Test_Base {
	const ICON_BUTTON_PATH = __DIR__ . '/../fixtures/icon-button.json';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../../migrations/';
	const ICON_BUTTON_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';
	const BADGE_ID = Composite_Widget_Id::ACME_PREFIX . 'badge';
	const UNKNOWN_ID = Composite_Widget_Id::ACME_PREFIX . 'unknown';

	private array $definitions = [];

	private int $copy_count = 0;

	/** @var array<int, string[]> */
	private array $styles_clears = [];

	/** @var array<string, array{path: string[], get_styles: callable}> */
	private array $registered = [];

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();
		remove_all_actions( 'elementor/atomic-widgets/styles/register' );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_RESET_ACTION );
		remove_all_actions( Widget_Styles_Registrar::DEFINITIONS_CHANGED_ACTION );
		remove_all_filters( Definitions_Revision::FILTER );
		delete_option( Compiled_Definitions_Cache::OPTION_NAME );
		( new Post_Widget_Ids() )->invalidate();

		$this->styles_clears = [];
		$this->registered = [];
		add_action( 'elementor/atomic-widgets/styles/clear', function ( array $path ) {
			$this->styles_clears[] = $path;
		} );

		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) )
		);
		$registry->register_from_json( self::ICON_BUTTON_PATH );

		$icon_button = $registry->get( self::ICON_BUTTON_ID );
		$this->definitions = [
			self::ICON_BUTTON_ID => $icon_button,
			self::BADGE_ID => array_merge( $icon_button, [ 'id' => self::BADGE_ID, 'title' => 'Badge' ] ),
		];
	}

	public function tearDown(): void {
		Migrations_Orchestrator::destroy();
		remove_all_actions( 'elementor/atomic-widgets/styles/register' );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION );
		remove_all_actions( Widget_Styles_Registrar::DEFINITIONS_CHANGED_ACTION );

		parent::tearDown();
	}

	public function test_register_hooks__registers_after_default_styles_and_before_global_classes() {
		// Arrange.
		$this->make_registrar()->register_hooks();

		// Act.
		$priorities = array_keys( $GLOBALS['wp_filter']['elementor/atomic-widgets/styles/register']->callbacks );

		// Assert.
		$this->assertSame( [ Widget_Styles_Registrar::REGISTER_PRIORITY ], $priorities );
	}

	public function test_register__registers_nothing_for_a_page_without_copies() {
		// Arrange.
		$this->make_registrar()->register_hooks();
		$post_id = $this->create_post_with_widgets( [] );

		// Act.
		$this->register_styles( [ $post_id ] );

		// Assert.
		$this->assertSame( [], $this->registered );
	}

	public function test_register__registers_only_the_widgets_the_page_uses_with_their_own_styles() {
		// Arrange.
		$this->make_registrar()->register_hooks();
		$post_id = $this->create_post_with_widgets( [ self::ICON_BUTTON_ID ] );

		// Act.
		$this->register_styles( [ $post_id ] );

		// Assert.
		$path = Widget_Styles_Registrar::get_styles_path( self::ICON_BUTTON_ID );
		$this->assertSame( [ $this->handle( $path ) ], array_keys( $this->registered ) );
		$this->assertSame( [ 'widget', Composite_Widget_Id::CORE_KEY_PREFIX . 'icon-button' ], $path );

		$styles = ( $this->registered[ $this->handle( $path ) ]['get_styles'] )();
		$this->assertSame( [
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root',
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--filled',
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label--button_style--filled',
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--outline',
			Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label--button_style--outline',
		], array_column( $styles, 'id' ) );
	}

	public function test_register__registers_the_widgets_of_every_rendered_post_once() {
		// Arrange.
		$this->make_registrar()->register_hooks();
		$page_id = $this->create_post_with_widgets( [ self::ICON_BUTTON_ID ] );
		$header_id = $this->create_post_with_widgets( [ self::BADGE_ID, self::ICON_BUTTON_ID ] );

		// Act.
		$this->register_styles( [ $page_id, $header_id ] );

		// Assert.
		$this->assertSame( [
			$this->handle( Widget_Styles_Registrar::get_styles_path( self::ICON_BUTTON_ID ) ),
			$this->handle( Widget_Styles_Registrar::get_styles_path( self::BADGE_ID ) ),
		], array_keys( $this->registered ) );
	}

	public function test_register__skips_copies_of_widgets_that_are_not_registered() {
		// Arrange.
		$this->make_registrar()->register_hooks();
		$post_id = $this->create_post_with_widgets( [ self::UNKNOWN_ID ] );

		// Act.
		$this->register_styles( [ $post_id ] );

		// Assert.
		$this->assertSame( [], $this->registered );
	}

	public function test_register__keeps_the_styles_of_an_archived_widget_for_its_copies() {
		// Arrange.
		$this->definitions[ self::BADGE_ID ][ Widgets_Definitions_Registry::ARCHIVED_KEY ] = true;
		$this->make_registrar()->register_hooks();
		$post_id = $this->create_post_with_widgets( [ self::BADGE_ID ] );

		// Act.
		$this->register_styles( [ $post_id ] );

		// Assert.
		$this->assertSame(
			[ $this->handle( Widget_Styles_Registrar::get_styles_path( self::BADGE_ID ) ) ],
			array_keys( $this->registered )
		);
	}

	public function test_definitions_changed__clears_only_the_widget_whose_style_changed() {
		// Arrange.
		$this->make_registrar()->register_hooks();
		$post_id = $this->create_post_with_widgets( [ self::ICON_BUTTON_ID, self::BADGE_ID ] );
		$this->register_styles( [ $post_id ] );

		$this->styles_clears = [];
		$this->definitions[ self::BADGE_ID ]['style']['defaults'] = [];

		// Act.
		do_action( Widget_Styles_Registrar::DEFINITIONS_CHANGED_ACTION );
		$this->register_styles( [ $post_id ] );

		// Assert.
		$this->assertSame( [ Widget_Styles_Registrar::get_styles_path( self::BADGE_ID ) ], $this->get_widget_styles_clears() );
	}

	public function test_styles_reset__clears_every_widget_file_without_clearing_the_definitions() {
		// Arrange.
		$this->make_registrar()->register_hooks();

		// Act.
		do_action( Compiled_Definitions_Cache::STYLES_RESET_ACTION );

		// Assert.
		$this->assertSame( [ [ Widget_Styles_Registrar::STYLES_KEY ] ], $this->styles_clears );
	}

	public function test_clear_cache__invalidates_every_widget_without_deleting_files() {
		// Arrange.
		Plugin::$instance->experiments->set_feature_default_state( 'e_optimized_css_files', Experiments_Manager::STATE_ACTIVE );
		$this->make_registrar()->register_hooks();
		$invalidated = [];
		add_action( 'elementor/atomic-widgets/styles/invalidate', function ( array $path ) use ( &$invalidated ) {
			$invalidated[] = $path;
		} );

		// Act.
		do_action( 'elementor/core/files/clear_cache' );

		// Assert.
		$this->assertContains( [ Widget_Styles_Registrar::STYLES_KEY ], $invalidated );
		$this->assertNotContains( [ Widget_Styles_Registrar::STYLES_KEY ], $this->styles_clears );
	}

	public function test_clear_cache__clears_every_widget_when_experiment_inactive() {
		// Arrange.
		Plugin::$instance->experiments->set_feature_default_state( 'e_optimized_css_files', Experiments_Manager::STATE_INACTIVE );
		$this->make_registrar()->register_hooks();
		$invalidated = [];
		add_action( 'elementor/atomic-widgets/styles/invalidate', function ( array $path ) use ( &$invalidated ) {
			$invalidated[] = $path;
		} );

		// Act.
		do_action( 'elementor/core/files/clear_cache' );

		// Assert.
		$this->assertContains( [ Widget_Styles_Registrar::STYLES_KEY ], $this->styles_clears );
		$this->assertSame( [], $invalidated );
	}

	private function make_registrar(): Widget_Styles_Registrar {
		return new Widget_Styles_Registrar(
			new Compiled_Definitions_Cache( fn () => $this->definitions ),
			new Post_Widget_Ids()
		);
	}

	private function register_styles( array $post_ids ): void {
		$styles_manager = $this->createMock( Atomic_Styles_Manager::class );
		$styles_manager->method( 'register' )->willReturnCallback( function ( array $path, callable $get_styles ) {
			$this->registered[ $this->handle( $path ) ] = [
				'path' => $path,
				'get_styles' => $get_styles,
			];
		} );

		$this->registered = [];

		do_action( 'elementor/atomic-widgets/styles/register', $styles_manager, $post_ids );
	}

	private function create_post_with_widgets( array $widget_ids ): int {
		$document = $this->factory()->documents->create_and_get( [ 'post_status' => 'publish' ] );

		$roots = array_map( fn ( string $widget_id ) => [
			'id' => 'copy-' . ++$this->copy_count,
			'elType' => 'e-flexbox',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
			'elements' => [],
		], $widget_ids );

		$document->update_json_meta( '_elementor_data', [
			[
				'id' => 'container',
				'elType' => 'e-flexbox',
				'elements' => $roots,
			],
		] );

		return $document->get_main_id();
	}

	private function get_widget_styles_clears(): array {
		return array_values( array_filter(
			$this->styles_clears,
			fn ( array $path ) => Widget_Styles_Registrar::STYLES_KEY === $path[0]
		) );
	}

	private function handle( array $path ): string {
		return implode( '-', $path );
	}
}
