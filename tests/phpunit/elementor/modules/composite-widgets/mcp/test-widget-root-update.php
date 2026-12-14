<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Core_Widgets;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Preset_Choice;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Root_Update;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Settings_Choice;
use Elementor\Modules\CompositeWidgets\Site\Site_Widgets_Access_Controller;
use Elementor\Modules\Mcp\Utils\Pro_Features_Discovery;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';

class Test_Widget_Root_Update extends Elementor_Test_Base {
	const ROOT_ID = 'widget-root-1';
	const PART_ID = 'widget-part-1';
	const PLAIN_ID = 'plain-el-1';
	const DURATION_INITIAL = 5;
	const DURATION_UPDATED = 10;

	public function tear_down() {
		remove_all_filters( Site_Widgets_Access_Controller::ACCESS_FILTER );
		parent::tear_down();
	}

	public function test_apply__switches_preset_and_resets_to_default_on_null() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act: switch from light to dark.
		$switch_warnings = $updater->apply( $node, [
			'presets' => [
				Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $switch_warnings );
		$this->assertTrue( $switch_warnings->is_empty() );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$node[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);

		// Act: reset to default with null.
		$reset_warnings = $updater->apply( $node, [
			'presets' => [
				Composite_Widgets_Registry_Factory::PRESET_ID => null,
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $reset_warnings );
		$this->assertTrue( $reset_warnings->is_empty() );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ],
			$node[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);
	}

	public function test_apply__skips_unknown_preset_and_keeps_current_option_on_unknown_option() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::OTHER_OPTION_ID );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act.
		$warnings = $updater->apply( $node, [
			'presets' => [
				'unknown_preset' => 'value',
				Composite_Widgets_Registry_Factory::PRESET_ID => 'neon',
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $warnings );
		$this->assertSame(
			[ Widget_Preset_Choice::PRESET_NOT_FOUND_WARNING, Widget_Preset_Choice::OPTION_NOT_FOUND_WARNING ],
			$warnings->codes()
		);
		$this->assertStringContainsString( Composite_Widgets_Registry_Factory::OTHER_OPTION_ID, $warnings->all()[1]['message'] );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$node[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);
	}

	public function test_apply__sets_changes_clears_settings_and_keeps_undeclared_keys() {
		// Arrange.
		$node = $this->timer_root( [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
			'future_key' => String_Prop_Type::generate( 'kept' ),
		] );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act: update duration, set message.
		$update_warnings = $updater->apply( $node, [
			'settings' => [
				'duration' => self::DURATION_UPDATED,
				'message' => 'Done',
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $update_warnings );
		$this->assertTrue( $update_warnings->is_empty() );
		$this->assertSame( [
			'duration' => Number_Prop_Type::generate( self::DURATION_UPDATED ),
			'future_key' => String_Prop_Type::generate( 'kept' ),
			'message' => String_Prop_Type::generate( 'Done' ),
		], $node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] );

		// Act: clear both declared keys with null; undeclared key stays.
		$clear_warnings = $updater->apply( $node, [
			'settings' => [
				'duration' => null,
				'message' => null,
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $clear_warnings );
		$this->assertTrue( $clear_warnings->is_empty() );
		$this->assertSame(
			[ 'future_key' => String_Prop_Type::generate( 'kept' ) ],
			$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]
		);

		// Act: clearing the last key removes `config` from the marker.
		unset( $node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]['future_key'] );
		$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
		];
		$updater->apply( $node, [ 'settings' => [ 'duration' => null ] ], self::ROOT_ID );

		// Assert.
		$this->assertArrayNotHasKey( Widget_Markers::CONFIG_KEY, $node[ Widget_Markers::WIDGET_KEY ] );
	}

	public function test_apply__invalid_setting_warns_and_keeps_stored_value() {
		// Arrange.
		$node = $this->timer_root( [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
		] );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act.
		$warnings = $updater->apply( $node, [
			'settings' => [
				'unknown_key' => 'x',
				'duration' => [ 'not-a-number' ],
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $warnings );
		$this->assertSame(
			[ Widget_Settings_Choice::SETTING_NOT_FOUND_WARNING, Widget_Settings_Choice::SETTING_INVALID_WARNING ],
			$warnings->codes()
		);
		$this->assertSame(
			[ 'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ) ],
			$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]
		);
	}

	public function test_apply__rejects_over_limit_config_without_mutating_node() {
		// Arrange.
		$original = $this->timer_root( [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
		] );
		$node = $original;
		$updater = new Widget_Root_Update( $this->registry() );
		$oversized = str_repeat( 'a', Widget_Markers::MAX_STRUCTURE_BYTES + 100 );

		// Act.
		$result = $updater->apply( $node, [
			'settings' => [
				'message' => $oversized,
			],
		], self::ROOT_ID );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] ?? null );
		$this->assertSame( $original, $node );
	}

	public function test_apply__rejects_widget_part_plain_element_and_unregistered_root() {
		// Arrange.
		$updater = new Widget_Root_Update( $this->registry() );
		$part = [
			'id' => self::PART_ID,
			'elType' => 'widget',
			'widgetType' => 'e-heading',
			Widget_Markers::PART_KEY => 'title',
		];
		$plain = [
			'id' => self::PLAIN_ID,
			'elType' => 'e-flexbox',
		];
		$unregistered = [
			'id' => self::ROOT_ID,
			'elType' => 'e-flexbox',
			Widget_Markers::WIDGET_KEY => [
				'id' => 'test/missing',
				'version' => 1,
			],
		];

		// Act.
		$part_error = $updater->apply( $part, [ 'presets' => [ 'tone' => 'dark' ] ], self::PART_ID );
		$plain_error = $updater->apply( $plain, [ 'presets' => [ 'tone' => 'dark' ] ], self::PLAIN_ID );
		$unregistered_error = $updater->apply( $unregistered, [ 'presets' => [ 'tone' => 'dark' ] ], self::ROOT_ID );

		// Assert.
		$this->assertWPError( $part_error );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $part_error->get_error_code() );
		$this->assertStringContainsString( 'part', $part_error->get_error_message() );

		$this->assertWPError( $plain_error );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $plain_error->get_error_code() );

		$this->assertWPError( $unregistered_error );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $unregistered_error->get_error_code() );
	}

	public function test_apply__returns_pro_discovery_for_unavailable_site_widget() {
		// Arrange.
		add_filter( Site_Widgets_Access_Controller::ACCESS_FILTER, fn () => Site_Widgets_Access_Controller::ACCESS_NONE );
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			fn () => null
		);
		$updater = new Widget_Root_Update( $registry );
		$node = [
			'id' => self::ROOT_ID,
			'elType' => 'e-flexbox',
			Widget_Markers::WIDGET_KEY => [
				'id' => Composite_Widgets_Registry_Factory::SITE_WIDGET_ID,
				'version' => 1,
			],
		];

		// Act.
		$result = $updater->apply( $node, [ 'presets' => [ 'tone' => 'dark' ] ], self::ROOT_ID );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( Pro_Features_Discovery::ERROR_CODE, $result->get_error_code() );
	}

	public function test_apply__rejects_non_map_or_empty_input() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act.
		$empty_error = $updater->apply( $node, [], self::ROOT_ID );
		$list_error = $updater->apply( $node, [ 'presets' ], self::ROOT_ID );
		$string_error = $updater->apply( $node, 'dark', self::ROOT_ID );

		// Assert.
		$this->assertWPError( $empty_error );
		$this->assertWPError( $list_error );
		$this->assertWPError( $string_error );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $empty_error->get_error_code() );
	}

	public function test_apply__warns_on_ignored_keys_with_hints() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );
		$updater = new Widget_Root_Update( $this->registry() );

		// Act.
		$warnings = $updater->apply( $node, [
			'values' => [ 'presets' => [ 'tone' => 'dark' ] ],
			'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
			'items' => [ 'list' => 3 ],
			'extra' => true,
		], self::ROOT_ID );

		// Assert.
		$this->assertNotWPError( $warnings );
		$details = $warnings->all();
		$this->assertCount( 4, $details );
		$this->assertSame(
			array_fill( 0, 4, Widget_Instance_Expander::KEY_IGNORED_WARNING ),
			array_column( $details, 'code' )
		);
		$this->assertStringContainsString( 'directly', $details[0]['message'] );
		$this->assertStringContainsString( 'build-composition', $details[1]['message'] );
		$this->assertStringContainsString( 'duplicate or delete', $details[2]['message'] );
	}

	public function test_parity__every_expander_config_key_is_handled_or_explicitly_insert_only() {
		// Arrange.
		$expander_keys = Widget_Instance_Expander::CONFIG_KEYS;
		$accounted_keys = array_merge( Widget_Root_Update::KEYS, Widget_Root_Update::INSERT_ONLY_KEYS );

		// Act.
		sort( $expander_keys );
		sort( $accounted_keys );

		// Assert.
		$this->assertSame( $expander_keys, $accounted_keys );
	}

	private function registry(): Widgets_Definitions_Registry {
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make( Core_Widgets::make( [ Settings_Widget_Fixture::class ] ) ),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			fn () => null
		);

		$registry->register( Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ) );
		$registry->register( Settings_Widget_Fixture::definition()->build() );

		return $registry;
	}

	private function card_root( string $option_id ): array {
		return [
			'id' => self::ROOT_ID,
			'elType' => 'e-flexbox',
			Widget_Markers::PART_KEY => 'root',
			Widget_Markers::WIDGET_KEY => [
				'id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
				'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
				'values' => [
					'presets' => [
						Composite_Widgets_Registry_Factory::PRESET_ID => $option_id,
					],
				],
			],
		];
	}

	private function timer_root( array $config = [] ): array {
		$marker = [
			'id' => Settings_Widget_Fixture::ID,
			'version' => 1,
		];

		if ( ! empty( $config ) ) {
			$marker[ Widget_Markers::CONFIG_KEY ] = $config;
		}

		return [
			'id' => self::ROOT_ID,
			'elType' => 'e-flexbox',
			Widget_Markers::PART_KEY => 'root',
			Widget_Markers::WIDGET_KEY => $marker,
		];
	}
}
