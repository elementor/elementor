<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Site_Definition_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/site-definition-fixture.php';
require_once __DIR__ . '/fixtures/composite-widget-id.php';

class Test_Widgets_Definitions_Registry extends Elementor_Test_Base {
	const EXAMPLES_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/';
	const MIGRATIONS_DIR = __DIR__ . '/../../../../../migrations/';
	const ICON_BUTTON_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';
	const NEWER_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'promo-v2';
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

		$this->assertSame( [ Composite_Widget_Id::build( 'pricing-card' ) ], array_keys( $this->registry->all() ) );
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

	/**
	 * @dataProvider core_definitions_provider
	 */
	public function test_register__every_core_definition_is_valid( string $core_definition ) {
		// Act.
		$registered = $this->registry->register( $core_definition::definition() );

		// Assert.
		$this->assertTrue( $registered );
		$this->assertSame( Widget_Definition::SOURCE_CODE, $this->registry->all()[ $core_definition::ID ]['source'] );
	}

	public function core_definitions_provider(): array {
		return array_map( fn ( string $core_definition ) => [ $core_definition ], Module::CORE_DEFINITIONS );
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
		$registered = $this->registry->get( Composite_Widget_Id::build( 'pricing-card' ) );
		$default_props = $registered['style']['defaults']['root']['variants'][0]['props'];
		$preset_props = $registered['style']['sections'][0]['fields'][0]['options'][1]['styles']['root']['variants'][0]['props'];

		$this->assertSame( Escaped_Html_Prop_Type::generate( 'Pro' ), $registered['template']['elements'][1]['settings']['title'] );

		foreach ( [ $default_props, $preset_props ] as $props ) {
			$this->assertSame( 'border-radius-v2', $props['border-radius']['$$type'] );
			$this->assertArrayHasKey( 'start-start', $props['border-radius']['value'] );
		}
	}

	public function test_register__rejects_a_code_definition_in_the_site_group() {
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

	public function test_construct__flags_in_progress_site_definitions() {
		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition(), true, true ] ] );

		// Assert.
		$registered = $registry->get( Site_Definition_Fixture::WIDGET_ID );
		$this->assertTrue( $registered[ Widgets_Definitions_Registry::ARCHIVED_KEY ] );
		$this->assertSame( Widgets_Definitions_Registry::STAGE_IN_PROGRESS, Widgets_Definitions_Registry::get_stage( $registered ) );
	}

	public function test_construct__ignores_a_stage_given_inside_the_site_definition() {
		// Arrange.
		$site_definition = Site_Definition_Fixture::definition();
		$site_definition[ Widgets_Definitions_Registry::STAGE_KEY ] = Widgets_Definitions_Registry::STAGE_IN_PROGRESS;

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ $site_definition, false ] ] );

		// Assert.
		$registered = $registry->get( Site_Definition_Fixture::WIDGET_ID );
		$this->assertArrayNotHasKey( Widgets_Definitions_Registry::STAGE_KEY, $registered );
		$this->assertSame( Widgets_Definitions_Registry::STAGE_PUBLISHED, Widgets_Definitions_Registry::get_stage( $registered ) );
	}

	public function test_construct__flags_superseded_site_definitions() {
		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition(), false, false, self::NEWER_WIDGET_ID ] ] );

		// Assert.
		$registered = $registry->get( Site_Definition_Fixture::WIDGET_ID );
		$this->assertSame( self::NEWER_WIDGET_ID, $registered[ Widgets_Definitions_Registry::SUPERSEDED_BY_KEY ] );
	}

	public function test_construct__ignores_a_superseded_by_given_inside_the_site_definition() {
		// Arrange.
		$site_definition = Site_Definition_Fixture::definition();
		$site_definition[ Widgets_Definitions_Registry::SUPERSEDED_BY_KEY ] = self::NEWER_WIDGET_ID;

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ $site_definition, false ] ] );

		// Assert.
		$registered = $registry->get( Site_Definition_Fixture::WIDGET_ID );
		$this->assertNotNull( $registered );
		$this->assertArrayNotHasKey( Widgets_Definitions_Registry::SUPERSEDED_BY_KEY, $registered );
	}

	public function test_construct__drops_site_definitions_outside_the_site_group() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );

		// Act.
		$registry = $this->make_registry_with_site_definitions( [ [ Site_Definition_Fixture::definition( Composite_Widget_Id::build( 'spoofed', 'widgets', 'acme' ) ), false ] ] );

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
	 * @param array<array{0: array, 1: bool, 2?: bool, 3?: string}> $definitions Definition, archived flag, and optional in-progress flag and newer widget id.
	 */
	private function make_registry_with_site_definitions( array $definitions ): Widgets_Definitions_Registry {
		return new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make( self::MIGRATIONS_DIR ) ),
			function ( Site_Definitions_Registrar $registrar ) use ( $definitions ) {
				foreach ( $definitions as $entry ) {
					$registrar->register( $entry[0], $entry[1], $entry[2] ?? false, $entry[3] ?? '' );
				}
			}
		);
	}

	private function read_example( string $file ): array {
		return json_decode( file_get_contents( self::EXAMPLES_DIR . $file ), true );
	}

	private function read_fixture(): array {
		return json_decode( file_get_contents( __DIR__ . '/fixtures/icon-button.json' ), true );
	}
}
