<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Site_Definition_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/site-definition-fixture.php';

class Test_Widgets_Definitions_Registry extends Elementor_Test_Base {
	const EXAMPLES_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../migrations/';
	const ICON_BUTTON_ID = 'elementor/icon-button';
	const INCORRECT_USAGE = Widgets_Definitions_Registry::class . '::register';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		Migrations_Orchestrator::destroy();

		$this->registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) )
		);
	}

	public function tearDown(): void {
		Migrations_Orchestrator::destroy();

		parent::tearDown();
	}

	public function test_register_from_json__registers_every_example() {
		foreach ( glob( self::EXAMPLES_DIR . '*.json' ) as $file ) {
			// Act.
			$registered = $this->registry->register_from_json( $file );

			// Assert.
			$this->assertTrue( $registered, basename( $file ) );
		}

		$this->assertSame( [ self::ICON_BUTTON_ID, 'elementor/pricing-card' ], array_keys( $this->registry->all() ) );
	}

	public function test_register__defaults_source_to_code() {
		// Arrange.
		$definition = $this->read_fixture();
		unset( $definition['source'] );

		// Act.
		$this->registry->register( $definition );

		// Assert.
		$this->assertSame( Widget_Definition::SOURCE_CODE, $this->registry->get( self::ICON_BUTTON_ID )['source'] );
	}

	public function test_register__definition_built_with_builders_matches_icon_button_json() {
		// Arrange.
		$json = $this->read_example( 'icon-button.json' );
		$definition = Widget_Definition::make( self::ICON_BUTTON_ID )
			->title( 'Icon button' )
			->template( $this->build_icon_button_template() )
			->general( $json['general'] )
			->style( [ 'sections' => $json['style']['sections'] ] )
			->default_style( 'root', $this->build_icon_button_root_style() );

		// Act.
		$registered = $this->registry->register( $definition );

		// Assert.
		$registered_definition = $this->registry->get( self::ICON_BUTTON_ID );

		$this->assertTrue( $registered );
		$this->assertEquals( $json['template'], $this->strip_builder_defaults( $registered_definition['template'] ) );
		$this->assertEquals( $json['style']['defaults'], $registered_definition['style']['defaults'] );
		$this->assertEquals( $json['style']['sections'], $registered_definition['style']['sections'] );
	}

	public function test_register__rejects_a_declared_site_source() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$definition = $this->read_fixture();
		$definition['source'] = Widget_Definition::SOURCE_SITE;

		// Act.
		$registered = $this->registry->register( $definition );

		// Assert.
		$this->assertFalse( $registered );
		$this->assertNull( $this->registry->get( self::ICON_BUTTON_ID ) );
	}

	public function test_register__drops_invalid_definition_with_doing_it_wrong() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$definition = $this->read_fixture();
		$definition['template']['elements'][0]['widgetType'] = 'e-tabs';

		// Act.
		$registered = $this->registry->register( $definition );

		// Assert.
		$this->assertFalse( $registered );
		$this->assertNull( $this->registry->get( self::ICON_BUTTON_ID ) );
	}

	public function test_register__rejects_duplicate_id() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$this->registry->register( $this->read_fixture() );
		$duplicate = $this->read_fixture();
		$duplicate['title'] = 'Duplicate';

		// Act.
		$registered = $this->registry->register( $duplicate );

		// Assert.
		$this->assertFalse( $registered );
		$this->assertSame( 'Icon button', $this->registry->get( self::ICON_BUTTON_ID )['title'] );
	}

	public function test_register_from_json__rejects_unreadable_file() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );

		// Act.
		$registered = $this->registry->register_from_json( self::EXAMPLES_DIR . 'missing.json' );

		// Assert.
		$this->assertFalse( $registered );
		$this->assertSame( [], $this->registry->all() );
	}

	public function test_register__migrates_template_default_and_preset_values() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$legacy_border_radius = [
			'$$type' => 'border-radius',
			'value' => [ 'top-left' => Size_Prop_Type::generate( [ 'size' => 12, 'unit' => 'px' ] ) ],
		];
		$definition['template']['elements'][1]['settings']['title'] = [
			'$$type' => 'html-v3',
			'value' => [
				'content' => String_Prop_Type::generate( 'Pro' ),
				'children' => [],
			],
		];
		$definition['style']['defaults']['root']['variants'][0]['props']['border-radius'] = $legacy_border_radius;
		$definition['style']['sections'][0]['fields'][0]['options'][1]['styles']['root']['variants'][0]['props']['border-radius'] = $legacy_border_radius;

		// Act.
		$this->registry->register( $definition );

		// Assert.
		$registered = $this->registry->get( 'elementor/pricing-card' );
		$default_props = $registered['style']['defaults']['root']['variants'][0]['props'];
		$preset_props = $registered['style']['sections'][0]['fields'][0]['options'][1]['styles']['root']['variants'][0]['props'];

		$this->assertSame( Escaped_Html_Prop_Type::generate( 'Pro' ), $registered['template']['elements'][1]['settings']['title'] );

		foreach ( [ $default_props, $preset_props ] as $props ) {
			$this->assertSame( 'border-radius-v2', $props['border-radius']['$$type'] );
			$this->assertArrayHasKey( 'start-start', $props['border-radius']['value'] );
		}
	}

	public function test_register__rejects_a_code_definition_in_the_site_namespace() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$definition = $this->read_fixture();
		$definition['id'] = Site_Definition_Fixture::WIDGET_ID;

		// Act.
		$registered = $this->registry->register( $definition );

		// Assert.
		$this->assertFalse( $registered );
		$this->assertNull( $this->registry->get( Site_Definition_Fixture::WIDGET_ID ) );
	}

	public function test_construct__registers_site_definitions_with_global_references() {
		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition(), false ] ] );

		// Assert.
		$registered = $registry->get( Site_Definition_Fixture::WIDGET_ID );

		$this->assertSame( Widget_Definition::SOURCE_SITE, $registered['source'] );
		$this->assertContains( Site_Definition_Fixture::GLOBAL_CLASS_ID, $registered['template']['settings']['classes']['value'] );
		$this->assertArrayNotHasKey( Widgets_Definitions_Registry::ARCHIVED_KEY, $registered );
	}

	public function test_construct__migrates_site_definitions() {
		// Arrange.
		$site_definition = Site_Definition_Fixture::definition();
		$site_definition['template']['elements'][0]['settings']['title'] = [
			'$$type' => 'html-v3',
			'value' => [
				'content' => String_Prop_Type::generate( 'Promo' ),
				'children' => [],
			],
		];

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ $site_definition, false ] ] );

		// Assert.
		$this->assertSame(
			Escaped_Html_Prop_Type::generate( 'Promo' ),
			$registry->get( Site_Definition_Fixture::WIDGET_ID )['template']['elements'][0]['settings']['title']
		);
	}

	public function test_construct__keeps_archived_site_definitions_registered_and_flagged() {
		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition(), true ] ] );

		// Assert.
		$this->assertTrue( $registry->get( Site_Definition_Fixture::WIDGET_ID )[ Widgets_Definitions_Registry::ARCHIVED_KEY ] );
	}

	public function test_construct__drops_site_definitions_outside_the_site_namespace() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition( 'acme/spoofed' ), false ] ] );

		// Assert.
		$this->assertSame( [], $registry->all() );
	}

	public function test_construct__drops_invalid_site_definitions() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$site_definition = Site_Definition_Fixture::definition();
		$site_definition['template']['elements'][0]['widgetType'] = 'e-tabs';

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ $site_definition, false ] ] );

		// Assert.
		$this->assertNull( $registry->get( Site_Definition_Fixture::WIDGET_ID ) );
	}

	/**
	 * @param array<array{0: array, 1: bool}> $definitions Definition and archived flag pairs.
	 */
	private function make_registry_with_site_definitions( array $definitions ): Widgets_Definitions_Registry {
		return new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) ),
			function ( Site_Definitions_Registrar $registrar ) use ( $definitions ) {
				foreach ( $definitions as [ $definition, $is_archived ] ) {
					$registrar->register( $definition, $is_archived );
				}
			}
		);
	}

	private function build_icon_button_root_style(): Style_Definition {
		$size = fn ( int $px ) => Size_Prop_Type::generate( [ 'size' => $px, 'unit' => 'px' ] );

		return Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( 'desktop' )->add_props( [
				'flex-direction' => String_Prop_Type::generate( 'row' ),
				'align-items' => String_Prop_Type::generate( 'center' ),
				'gap' => $size( 8 ),
				'padding' => $size( 12 ),
				'border-radius' => $size( 8 ),
				'border-width' => $size( 1 ),
				'border-style' => String_Prop_Type::generate( 'solid' ),
				'border-color' => Color_Prop_Type::generate( '#111111' ),
			] )
		);
	}

	private function build_icon_button_template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [
				'link' => Link_Prop_Type::generate( [
					'destination' => Url_Prop_Type::generate( '#' ),
					'isTargetBlank' => Boolean_Prop_Type::generate( false ),
				] ),
			] )
			->children( [
				Widget_Builder::make( 'e-svg' )->part( 'icon' )->build(),
				Widget_Builder::make( 'e-paragraph' )
					->part( 'label' )
					->settings( [ 'paragraph' => Escaped_Html_Prop_Type::generate( 'Click me' ) ] )
					->build(),
			] )
			->build();
	}

	private function strip_builder_defaults( array $node ): array {
		$node = array_filter( $node, fn ( $value, $key ) => ! (
			( 'isLocked' === $key && false === $value ) ||
			( in_array( $key, [ 'editor_settings', 'settings' ], true ) && [] === $value )
		), ARRAY_FILTER_USE_BOTH );

		if ( isset( $node['elements'] ) ) {
			$node['elements'] = array_map( fn ( array $child ) => $this->strip_builder_defaults( $child ), $node['elements'] );
		}

		return $node;
	}

	private function read_example( string $file ): array {
		return json_decode( file_get_contents( self::EXAMPLES_DIR . $file ), true );
	}

	private function read_fixture(): array {
		return json_decode( file_get_contents( __DIR__ . '/fixtures/icon-button.json' ), true );
	}
}
