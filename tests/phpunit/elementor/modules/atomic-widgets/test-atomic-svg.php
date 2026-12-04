<?php

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg\Atomic_Svg;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg_Compact_Demo\Atomic_Svg_Compact_Demo;
use Elementor\Modules\AtomicWidgets\PropTypes\Image_Attachment_Id_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Svg_Src_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Spatie\Snapshots\MatchesSnapshots;

class Test_Atomic_Svg extends Elementor_Test_Base {
	use MatchesSnapshots;

	const TEST_RESOURCES_DIR = __DIR__ . '/../../../resources/';

	protected $instance;

	public function setUp() : void {
		parent::setUp();

		add_filter( 'get_attached_file', function( $path, $attachment_id ) {
			if ( $attachment_id === 123 ) {
				return self::TEST_RESOURCES_DIR . 'test.svg';
			}

			return $path;
		}, 10, 2 );

		add_filter( 'pre_http_request', function( $preempt, $args, $url ) {
			if ( $url === self::TEST_RESOURCES_DIR . 'test.svg' ) {
				return $this->mock_http_response( '<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h100v100H0z"/></svg>' );
			}

			if ( $url === Atomic_Svg::DEFAULT_SVG_URL ) {
				return $this->mock_http_response( file_get_contents( Atomic_Svg::DEFAULT_SVG_PATH ) );
			}

			return $preempt;
		}, 10, 3 );

		add_filter( 'pre_filesystem_method', function() {
			return 'direct';
		} );

		WP_Filesystem();
		global $wp_filesystem;
		$wp_filesystem->put_contents(
			self::TEST_RESOURCES_DIR . 'test.svg',
			'<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h100v100H0z"/></svg>'
		);
	}

	public function test__default_svg_structure() : void {
		// Arrange
		$mock_svg = [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Svg::get_element_type(),
		];

		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock_svg );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__base_styles_leave_the_size_to_the_inline_css() : void {
		// Arrange
		$svg = new Atomic_Svg();

		// Act
		$base_styles = array_values( $svg->get_base_styles() );
		$props = array_merge( ...array_map( fn( $variant ) => array_keys( $variant['props'] ), $base_styles[0]['variants'] ) );

		// Assert
		$this->assertNotContains( 'width', $props );
		$this->assertNotContains( 'height', $props );
		$this->assertContains( 'display', $props );
	}

	public function test__render_svg_from_id() : void {
		// Arrange
		$mock_svg = $this->get_mock_svg();
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock_svg );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__render_svg_from_url() : void {
		// Arrange
		$mock_svg = $this->get_mock_svg( true );
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock_svg );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertMatchesSnapshot( $rendered_output );
	}

	/**
	 * @dataProvider link_href_provider
	 */
	public function test__should_render_svg_wrapped_in_link( $href ) : void {
		$element = [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => Svg_Src_Prop_Type::generate( [
					'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
					'url' => null,
				] ),
				'link' => [
					'href' => $href,
					'target' => '_blank',
					'tag' => 'a',
				]
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];

		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $element );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__should_not_render_svg_wrapped_in_link_if_link_object_not_well_defined() : void {
		$element = [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => Svg_Src_Prop_Type::generate( [
					'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
					'url' => null,
				] ),
				'link' => [
					'href' => '',
					'target' => '_blank',
					'tag' => 'a',
				]
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];

		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $element );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertMatchesSnapshot( $rendered_output );
	}

	private function get_mock_svg( $is_url = false ) {
		$svg = $is_url
			? Svg_Src_Prop_Type::generate( [
				'id' => null,
				'url' => Url_Prop_Type::generate( self::TEST_RESOURCES_DIR . 'test.svg' ),
			] )
			: Svg_Src_Prop_Type::generate( [
				'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
				'url' => null,
			] );

		return [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => $svg,
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
	}
	public function test__render_svg_with_interactions(): void {
		// Arrange.
		$mock_with_interactions = [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Svg::get_element_type(),
			'interactions' => [
				'version' => 1,
				'items' => [
					[
						'animation' => [
							'animation_type' => 'full-preset',
							'animation_id' => 'load-fade-in--300-0',
						],
					],
				],
			],
		];
		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( $mock_with_interactions );

		// Act.
		ob_start();
		$widget_instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__svg_element_has_data_interaction_id_attribute(): void {
		// Arrange
		$mock_svg = [
			'id' => 'test123',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock_svg );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertStringContainsString( 'data-interaction-id="test123"', $rendered_output );
	}

	public function test__svg_element_has_data_interaction_id_attribute_when_wrapped_in_link(): void {
		// Arrange
		$element = [
			'id' => 'linked456',
			'elType' => 'widget',
			'settings' => [
				'svg' => Svg_Src_Prop_Type::generate( [
					'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
					'url' => null,
				] ),
				'link' => [
					'href' => 'https://elementor.com',
					'target' => '_blank',
					'tag' => 'a',
				]
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $element );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert
		$this->assertStringContainsString( 'data-interaction-id="linked456"', $rendered_output );
	}

	public function test__render_svg_with_action_link(): void {
		// Arrange.
		$element = [
			'id' => 'linked456',
			'elType' => 'widget',
			'settings' => [
				'svg' => Svg_Src_Prop_Type::generate( [
					'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
					'url' => null,
				] ),
				'link' => [
					'href' => 'https://very.dynamic.content.elementor',
					'target' => '_blank',
					'tag' => 'button',
				]
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $element );

		// Act
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
		$this->assertStringContainsString( 'data-action-link="https://very.dynamic.content.elementor"', $rendered_output );
		$this->assertStringContainsString( '<button', $rendered_output );
		$this->assertStringNotContainsString( '<a', $rendered_output );
		$this->assertStringNotContainsString( 'href="', $rendered_output );
	}

	public function link_href_provider(): array {
		return [
			'External link' => [ 'https://elementor.com' ],
			'ID link'       => [ '#element-id' ],
		];
	}

	public function test__render_svg_with_cssid_should_emit_unescaped_id_attribute(): void {
		// Arrange.
		$mock = [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'_cssid' => 'my-custom-id',
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock );

		// Act.
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( 'id="my-custom-id"', $rendered_output );
		$this->assertStringNotContainsString( 'id=&quot;', $rendered_output );
	}

	public function test__render_linked_svg_with_cssid_should_emit_unescaped_id_attribute(): void {
		// Arrange.
		$mock = [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'_cssid' => 'my-custom-id',
				'svg' => Svg_Src_Prop_Type::generate( [
					'id' => Image_Attachment_Id_Prop_Type::generate( 123 ),
					'url' => null,
				] ),
				'link' => [
					'href' => 'https://elementor.com',
					'target' => '_blank',
					'tag' => 'a',
				],
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		];
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock );

		// Act.
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( 'id="my-custom-id"', $rendered_output );
		$this->assertStringNotContainsString( 'id=&quot;', $rendered_output );
	}

	public function test__null_svg_renders_default_icon() : void {
		// Arrange.
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => null,
			],
			'widgetType' => Atomic_Svg::get_element_type(),
		] );

		// Act.
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( '<svg', $rendered_output );
	}

	public function test__compact_demo_none_value_hides_rendered_icon() : void {
		// Arrange.
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => String_Prop_Type::generate( Atomic_Svg_Compact_Demo::SVG_NONE_VALUE ),
			],
			'widgetType' => Atomic_Svg_Compact_Demo::get_element_type(),
		] );

		// Act.
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringNotContainsString( '<svg', $rendered_output );
	}

	public function test__compact_demo_null_value_renders_default_icon() : void {
		// Arrange.
		$this->instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'abcd123',
			'elType' => 'widget',
			'settings' => [
				'svg' => null,
			],
			'widgetType' => Atomic_Svg_Compact_Demo::get_element_type(),
		] );

		// Act.
		ob_start();
		$this->instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( '<svg', $rendered_output );
	}

	public function test__initial_config_marks_svg_as_new_in_4_4(): void {
		// Act.
		$config = ( new Atomic_Svg() )->get_initial_config();

		// Assert.
		$this->assertSame( '4.4', $config['new_until_version'] ?? null );
	}

	private function mock_http_response( string $body ) : array {
		return [
			'headers' => [],
			'body' => $body,
			'response' => [
				'code' => WP_Http::OK,
				'message' => 'OK',
			],
			'cookies' => [],
			'filename' => null,
		];
	}
}
