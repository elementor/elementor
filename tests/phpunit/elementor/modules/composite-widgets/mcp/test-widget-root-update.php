<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Preset_Choice;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Root_Update;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Settings_Choice;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';
require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Widget_Root_Update extends Elementor_Test_Base {
	const ROOT_ID = 'widget-root-1';
	const PART_ID = 'widget-part-1';
	const PLAIN_ID = 'plain-el-1';
	const DURATION_INITIAL = 5;
	const DURATION_UPDATED = 10;

	public function test_apply__switches_preset_and_resets_to_default_on_null() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );
		$registry = $this->registry();

		// Act: switch from light to dark.
		$switched = Widget_Root_Update::apply( $node, [
			'presets' => [
				Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
			],
		], self::ROOT_ID, $registry );

		// Assert.
		$this->assertNull( $switched['error'] );
		$this->assertTrue( $switched['warnings']->is_empty() );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$node[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);

		// Act: reset to default with null.
		$reset = Widget_Root_Update::apply( $node, [
			'presets' => [
				Composite_Widgets_Registry_Factory::PRESET_ID => null,
			],
		], self::ROOT_ID, $registry );

		// Assert.
		$this->assertNull( $reset['error'] );
		$this->assertTrue( $reset['warnings']->is_empty() );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ],
			$node[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);
	}

	public function test_apply__skips_unknown_preset_and_keeps_current_option_on_unknown_option() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::OTHER_OPTION_ID );

		// Act.
		$result = Widget_Root_Update::apply( $node, [
			'presets' => [
				'unknown_preset' => 'value',
				Composite_Widgets_Registry_Factory::PRESET_ID => 'neon',
			],
		], self::ROOT_ID, $this->registry() );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertSame(
			[ Widget_Preset_Choice::PRESET_NOT_FOUND_WARNING, Widget_Preset_Choice::OPTION_NOT_FOUND_WARNING ],
			$result['warnings']->codes()
		);
		$this->assertStringContainsString( Composite_Widgets_Registry_Factory::OTHER_OPTION_ID, $result['warnings']->all()[1]['message'] );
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
		$registry = $this->registry();

		// Act: update duration, set message.
		$updated = Widget_Root_Update::apply( $node, [
			'settings' => [
				'duration' => self::DURATION_UPDATED,
				'message' => 'Done',
			],
		], self::ROOT_ID, $registry );

		// Assert.
		$this->assertNull( $updated['error'] );
		$this->assertTrue( $updated['warnings']->is_empty() );
		$this->assertSame( [
			'duration' => Number_Prop_Type::generate( self::DURATION_UPDATED ),
			'future_key' => String_Prop_Type::generate( 'kept' ),
			'message' => String_Prop_Type::generate( 'Done' ),
		], $node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] );

		// Act: clear both declared keys with null; undeclared key stays.
		$cleared = Widget_Root_Update::apply( $node, [
			'settings' => [
				'duration' => null,
				'message' => null,
			],
		], self::ROOT_ID, $registry );

		// Assert.
		$this->assertNull( $cleared['error'] );
		$this->assertTrue( $cleared['warnings']->is_empty() );
		$this->assertSame(
			[ 'future_key' => String_Prop_Type::generate( 'kept' ) ],
			$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]
		);

		// Act: clearing the last key removes `config` from the marker.
		$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
		];
		Widget_Root_Update::apply( $node, [ 'settings' => [ 'duration' => null ] ], self::ROOT_ID, $registry );

		// Assert.
		$this->assertArrayNotHasKey( Widget_Markers::CONFIG_KEY, $node[ Widget_Markers::WIDGET_KEY ] );
	}

	public function test_apply__invalid_setting_warns_and_keeps_stored_value() {
		// Arrange.
		$node = $this->timer_root( [
			'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ),
		] );

		// Act.
		$result = Widget_Root_Update::apply( $node, [
			'settings' => [
				'unknown_key' => 'x',
				'duration' => [ 'not-a-number' ],
			],
		], self::ROOT_ID, $this->registry() );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertSame(
			[ Widget_Settings_Choice::SETTING_NOT_FOUND_WARNING, Widget_Settings_Choice::SETTING_INVALID_WARNING ],
			$result['warnings']->codes()
		);
		$this->assertSame(
			[ 'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ) ],
			$node[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ]
		);
	}

	public function test_apply__rejects_over_limit_config_and_leaves_presets_and_node_unchanged() {
		// Arrange.
		$original = $this->timer_root(
			[ 'duration' => Number_Prop_Type::generate( self::DURATION_INITIAL ) ],
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID ]
		);
		$node = $original;
		$oversized = str_repeat( 'a', Widget_Markers::MAX_STRUCTURE_BYTES + 100 );

		// Act.
		$result = Widget_Root_Update::apply( $node, [
			'presets' => [
				Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
			],
			'settings' => [
				'message' => $oversized,
			],
		], self::ROOT_ID, $this->registry() );

		// Assert.
		$this->assertWPError( $result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result['error']->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result['error']->get_error_data()['status'] ?? null );
		$this->assertSame( $original, $node );
	}

	public function test_apply__rejects_widget_part_plain_element_and_unregistered_root() {
		// Arrange.
		$registry = $this->registry();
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
				'id' => Composite_Widget_Id::build( 'missing', 'widgets', 'test' ),
				'version' => 1,
			],
		];

		// Act.
		$part_result = Widget_Root_Update::apply( $part, [ 'presets' => [ 'tone' => 'dark' ] ], self::PART_ID, $registry );
		$plain_result = Widget_Root_Update::apply( $plain, [ 'presets' => [ 'tone' => 'dark' ] ], self::PLAIN_ID, $registry );
		$unregistered_result = Widget_Root_Update::apply( $unregistered, [ 'presets' => [ 'tone' => 'dark' ] ], self::ROOT_ID, $registry );

		// Assert.
		$this->assertWPError( $part_result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $part_result['error']->get_error_code() );
		$this->assertStringContainsString( 'root', $part_result['error']->get_error_message() );

		$this->assertWPError( $plain_result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $plain_result['error']->get_error_code() );

		$this->assertWPError( $unregistered_result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $unregistered_result['error']->get_error_code() );
		$this->assertStringContainsString( 'not registered', $unregistered_result['error']->get_error_message() );
	}

	public function test_apply__rejects_empty_input() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );

		// Act.
		$result = Widget_Root_Update::apply( $node, [], self::ROOT_ID, $this->registry() );

		// Assert.
		$this->assertWPError( $result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result['error']->get_error_code() );
	}

	public function test_apply__warns_on_ignored_keys() {
		// Arrange.
		$node = $this->card_root( Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID );

		// Act.
		$result = Widget_Root_Update::apply( $node, [
			'values' => [ 'presets' => [ 'tone' => 'dark' ] ],
			'widget_id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
			'extra' => true,
		], self::ROOT_ID, $this->registry() );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertSame(
			array_fill( 0, 3, Widget_Instance_Expander::KEY_IGNORED_WARNING ),
			array_column( $result['warnings']->all(), 'code' )
		);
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
			Widget_Definition_Validator::make( Native_Widgets::make( [ Settings_Widget_Fixture::class ] ) ),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			fn () => null
		);

		$registry->register( Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ) );
		$registry->register( $this->timer_definition_with_preset() );

		return $registry;
	}

	private function timer_definition_with_preset(): array {
		$definition = Settings_Widget_Fixture::definition()->build();
		$definition['style'] = [
			'sections' => [
				[
					'section' => 'Style',
					'fields' => [
						[
							'id' => Composite_Widgets_Registry_Factory::PRESET_ID,
							'label' => 'Tone',
							'default' => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID,
							'options' => [
								[
									'id' => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID,
									'label' => 'Light',
									'styles' => [],
								],
								[
									'id' => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
									'label' => 'Dark',
									'styles' => [],
								],
							],
						],
					],
				],
			],
		];

		return $definition;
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

	private function timer_root( array $config = [], array $presets = [] ): array {
		$marker = [
			'id' => Settings_Widget_Fixture::ID,
			'version' => 1,
		];

		if ( ! empty( $presets ) ) {
			$marker['values'] = [ 'presets' => $presets ];
		}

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
