<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Schema_Resolver;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

/**
 * @group prop-type-migrations
 */
class Test_Widget_Config_Migration extends Elementor_Test_Base {
	const WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'timer';
	const OTHER_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'other';
	const STORED_DURATION = 2;
	const FILTER_PRIORITY = 20;

	private int $schema_filter_calls = 0;

	public function setUp(): void {
		parent::setUp();

		$this->schema_filter_calls = 0;
		Migrations_Orchestrator::destroy();

		add_filter( Schema_Resolver::WIDGET_CONFIG_SCHEMA_FILTER, [ $this, 'get_settings_schema' ], self::FILTER_PRIORITY, 2 );
	}

	public function tearDown(): void {
		remove_filter( Schema_Resolver::WIDGET_CONFIG_SCHEMA_FILTER, [ $this, 'get_settings_schema' ], self::FILTER_PRIORITY );
		Migrations_Orchestrator::destroy();

		parent::tearDown();
	}

	public function get_settings_schema( $schema, string $widget_id ) {
		++$this->schema_filter_calls;

		return self::WIDGET_ID === $widget_id ? [ 'duration' => Size_Prop_Type::make(), 'delay' => Size_Prop_Type::make() ] : $schema;
	}

	public function test_migrate_data__asks_for_the_settings_schema_once_per_widget_copy() {
		// Arrange.
		$data = array_merge( $this->document( self::WIDGET_ID ), $this->document( self::WIDGET_ID ) );

		foreach ( array_keys( $data ) as $index ) {
			$data[ $index ]['widget']['config']['delay'] = Number_Prop_Type::generate( self::STORED_DURATION );
		}

		// Act.
		$has_changes = Migrations_Orchestrator::make( $this->get_migrations_path() )->migrate_data( $data );

		// Assert.
		$this->assertTrue( $has_changes );
		$this->assertSame( 2, $this->schema_filter_calls );

		foreach ( $data as $element ) {
			$this->assertSame( Size_Prop_Type::get_key(), $element['widget']['config']['duration']['$$type'] );
			$this->assertSame( Size_Prop_Type::get_key(), $element['widget']['config']['delay']['$$type'] );
		}
	}

	public function test_migrate_data__leaves_the_config_of_a_marker_without_an_id() {
		// Arrange.
		$data = array_merge( $this->document( self::WIDGET_ID ), $this->document( self::WIDGET_ID ) );
		unset( $data[1]['widget']['id'] );

		// Act.
		Migrations_Orchestrator::make( $this->get_migrations_path() )->migrate_data( $data );

		// Assert.
		$this->assertSame( Size_Prop_Type::get_key(), $data[0]['widget']['config']['duration']['$$type'] );
		$this->assertSame( Number_Prop_Type::generate( self::STORED_DURATION ), $data[1]['widget']['config']['duration'] );
	}

	public function test_migrate_data__migrates_a_widget_setting_to_its_current_prop_type() {
		// Arrange.
		$data = $this->document( self::WIDGET_ID );

		// Act.
		$has_changes = Migrations_Orchestrator::make( $this->get_migrations_path() )->migrate_data( $data );

		// Assert.
		$this->assertTrue( $has_changes );
		$this->assertSame( Size_Prop_Type::get_key(), $data[0]['widget']['config']['duration']['$$type'] );
	}

	public function test_migrate_data__leaves_settings_of_a_widget_without_a_schema() {
		// Arrange.
		$data = $this->document( self::OTHER_WIDGET_ID );

		// Act.
		$has_changes = Migrations_Orchestrator::make( $this->get_migrations_path() )->migrate_data( $data );

		// Assert.
		$this->assertFalse( $has_changes );
		$this->assertSame( Number_Prop_Type::generate( self::STORED_DURATION ), $data[0]['widget']['config']['duration'] );
	}

	/**
	 * The marker comes after `elements`, as saved: the element context is then the last child's.
	 */
	private function document( string $widget_id ): array {
		return [
			[
				'id' => 'root',
				'elType' => 'e-flexbox',
				'elements' => [
					[
						'id' => 'label',
						'elType' => 'widget',
						'widgetType' => 'e-heading',
					],
				],
				'widget' => [
					'id' => $widget_id,
					'version' => 1,
					'config' => [
						'duration' => Number_Prop_Type::generate( self::STORED_DURATION ),
					],
				],
			],
		];
	}

	private function get_migrations_path(): string {
		return dirname( __DIR__, 6 ) . '/migrations/';
	}
}
