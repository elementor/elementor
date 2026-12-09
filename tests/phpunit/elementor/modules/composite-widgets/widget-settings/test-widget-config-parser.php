<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Config_Parser;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/settings-widget-fixture.php';

class Test_Widget_Config_Parser extends Elementor_Test_Base {
	const SAVED_DURATION = 5;

	private Widget_Config_Parser $parser;

	public function setUp(): void {
		parent::setUp();

		$this->parser = new Widget_Config_Parser( Native_Widgets::make( [ Settings_Widget_Fixture::class, Icon_Button::class ] ) );
	}

	public function test_parse_document__keeps_valid_declared_settings() {
		// Arrange.
		$config = [
			'duration' => Number_Prop_Type::generate( self::SAVED_DURATION ),
			'message' => String_Prop_Type::generate( 'Done' ),
		];

		// Act.
		$data = $this->parser->parse_document( $this->document( Settings_Widget_Fixture::ID, $config ) );

		// Assert.
		$this->assertSame( $config, $this->get_root_config( $data ) );
	}

	public function test_parse_document__drops_invalid_declared_settings() {
		// Arrange.
		$config = [
			'duration' => String_Prop_Type::generate( 'slow' ),
			'message' => String_Prop_Type::generate( 'Done' ),
		];

		// Act.
		$data = $this->parser->parse_document( $this->document( Settings_Widget_Fixture::ID, $config ) );

		// Assert.
		$this->assertSame( [ 'message' => String_Prop_Type::generate( 'Done' ) ], $this->get_root_config( $data ) );
	}

	public function test_parse_document__keeps_settings_the_widget_does_not_declare() {
		// Arrange.
		$future_setting = [ 'speed' => Number_Prop_Type::generate( 1 ) ];

		// Act.
		$data = $this->parser->parse_document( $this->document( Settings_Widget_Fixture::ID, $future_setting ) );

		// Assert.
		$this->assertSame( $future_setting, $this->get_root_config( $data ) );
	}

	public function test_parse_document__removes_a_config_left_empty() {
		// Arrange.
		$config = [ 'duration' => String_Prop_Type::generate( 'slow' ) ];

		// Act.
		$data = $this->parser->parse_document( $this->document( Settings_Widget_Fixture::ID, $config ) );

		// Assert.
		$this->assertArrayNotHasKey( 'config', $data['elements'][0]['widget'] );
	}

	/**
	 * @dataProvider untouched_widget_provider
	 */
	public function test_parse_document__leaves_a_widget_without_settings_schema_untouched( string $widget_id ) {
		// Arrange.
		$config = [ 'duration' => String_Prop_Type::generate( 'slow' ) ];

		// Act.
		$data = $this->parser->parse_document( $this->document( $widget_id, $config ) );

		// Assert.
		$this->assertSame( $config, $this->get_root_config( $data ) );
	}

	public function untouched_widget_provider(): array {
		return [
			'native widget without settings' => [ Icon_Button::ID ],
			'widget that is not native' => [ 'site/promo' ],
		];
	}

	public function test_parse_document__parses_nested_roots() {
		// Arrange.
		$config = [ 'duration' => String_Prop_Type::generate( 'slow' ) ];
		$document = [
			'elements' => [
				[
					'id' => 'outer',
					'elType' => 'e-flexbox',
					'elements' => $this->document( Settings_Widget_Fixture::ID, $config )['elements'],
				],
			],
		];

		// Act.
		$data = $this->parser->parse_document( $document );

		// Assert.
		$this->assertArrayNotHasKey( 'config', $data['elements'][0]['elements'][0]['widget'] );
	}

	private function document( string $widget_id, array $config ): array {
		return [
			'elements' => [
				[
					'id' => 'root',
					'elType' => 'e-flexbox',
					'part' => 'root',
					'widget' => [
						'id' => $widget_id,
						'version' => 1,
						'config' => $config,
					],
					'elements' => [],
				],
			],
		];
	}

	private function get_root_config( array $data ): ?array {
		return $data['elements'][0]['widget']['config'] ?? null;
	}
}
