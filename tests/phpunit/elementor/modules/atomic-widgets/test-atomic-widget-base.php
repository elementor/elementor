<?php

namespace Elementor\Testing\Modules\AtomicWidgets;

use Elementor\Core\DynamicTags\Tag;
use Elementor\Core\Utils\Collection;
use Elementor\Modules\AtomicWidgets\Elements\Base\Atomic_Widget_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Controls\Section;
use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Textarea_Control;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Classes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Image_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Modules\Components\PropTypes\Overridable_Prop_Type;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../composite-widgets/fixtures/composite-widget-id.php';

class Test_Atomic_Widget_Base extends Elementor_Test_Base {

	/**
	 * @dataProvider get_atomic_settings_data_provider
	 */
	public function test_get_atomic_settings( $args, $arrange_cb = null ) {
		// Arrange.
		$cleanup = $arrange_cb ? $arrange_cb() : null;

		$widget = $this->make_mock_widget( [
			'props_schema' => $args['prop_types'],
			'settings' => $args['settings'],
		] );

		// Act.
		$settings = $widget->get_atomic_settings();
		array_pop( $settings ); // remove common settings

		$settings = $this->filter_out_extra_fields( $settings );

		// Assert.
		$this->assertSame( $args['result'], $settings );

		if ( $cleanup ) {
			$cleanup();
		}
	}

	public function get_atomic_settings_data_provider() {
		return [
			'basic' => [
				'args' => [
					'prop_types' => [
						'text' => String_Prop_Type::make()->default( 'The greatest text' ),
						'tag' => String_Prop_Type::make()->default( 'h2' ),
						'link' => Link_Prop_Type::make(),
					],
					'settings' => [
						'text' => [ '$$type' => 'string', 'value' => 'This text is more great than the greatest text'],
						'invalid_prop' => [ '$$type' => 'string', 'value' => 'This prop is not in the schema'],
						'link' => [
							'$$type' => 'link',
							'value' => [
								'destination' => [
									'$$type' => 'url',
									'value' => 'https://elementor.com',
								],
								'isTargetBlank' => true,
							],
						],
					],
					'result' => [
						'text' => 'This text is more great than the greatest text',
						'tag' => 'h2',
						'link' => [
							'tag' => 'a',
							'attributes' => 'href="https://elementor.com" target="_blank"',
						],
					],
				]
			],
			'support_disabled' => [
				'args' => [
					'prop_types' => [
						'non_disabled_prop' => String_Prop_Type::make(),
						'disabled_prop' => String_Prop_Type::make(),
					],
					'settings' => [
						'non_disabled_prop' => [
							'$$type' => 'string',
							'disabled' => false,
							'value' => 'Awesome!'
						],
						'disabled_prop' => [
							'$$type' => 'string',
							'disabled' => true,
							'value' => 'Should be null'
						]
					],
					'result' => [
						'non_disabled_prop' => 'Awesome!',
						'disabled_prop' => null,
					]
				]
			],
			'cannot transform value' => [
				'args' => [
					'prop_types' => [
						'text' => String_Prop_Type::make()->default( 'Not transformable' ),
					],
					'settings' => [
						'text' => [
							'$$type' => 'not_transformable',
							'value' => 'Not transformable',
						],
					],
					'result' => [
						'text' => null,
					],
				]
			],
			'transform classes' => [
				'args' => [
					'prop_types' => [
						'classes' => Classes_Prop_Type::make()->default( [] ),
						'inner_classes' => Classes_Prop_Type::make()->default( [] ),
						'outer_classes' => Classes_Prop_Type::make()->default( [] ),
					],
					'settings' => [
						'classes' => [
							'$$type' => 'classes',
							'value' => [ 'one', 'two', 'three', null ],
						],
						'outer_classes' => [
							'$$type' => 'classes',
							'value' => 111, // Invalid value for classes
						],
					],
					'result' => [
						'classes' => [ 'one', 'two', 'three' ],
						'inner_classes' => [],
						'outer_classes' => null,
					],
				],
			],
			'transform dynamic' => [
				'args' => [
					'prop_types' => [
						'text' => String_Prop_Type::make()->default( 'Cool cool cool' ),
						'text_2' => String_Prop_Type::make(),
						'invalid_name' => String_Prop_Type::make(),
						'invalid_settings' => String_Prop_Type::make(),
					],
					'settings' => [
						'text' => [
							'$$type' => 'dynamic',
							'value' => [
								'name' => 'dynamic-tag',
								'settings' => [
									'before' => [
										'$$type' => 'string',
										'value' => 'Before text - ',
									],
									'not-in-schema' => [
										'$$type' => 'string',
										'value' => 'Not in schema',
									],
								],
							],
						],
						'text_2' => [
							'$$type' => 'dynamic',
							'value' => [
								'name' => 'not-exist-dynamic-tag',
								'settings' => []
							],
						],
						'invalid_name' => [
							'$$type' => 'dynamic',
							'value' => [
								'name' => 123,
								'settings' => []
							],
						],
						'invalid_settings' => [
							'$$type' => 'dynamic',
							'value' => [
								'name' => 'dynamic-tag',
								'settings' => 'Invalid Before - ',
							],
						],
					],
					'result' => [
						'text' => 'Before text - Dynamic tag content',
						'text_2' => null,
						'invalid_name' => null,
						'invalid_settings' => null,
					],
				],
				'arrange_cb' => function() {
					Plugin::$instance->dynamic_tags->register(
						new class() extends Tag {
							public function get_name() { return 'dynamic-tag'; }
							public function get_group() { return 'dynamic'; }
							public function get_categories() { return [ 'text' ]; }
							public function get_title() { return 'Dynamic Tag'; }
							public function get_content( array $options = [] ) {
								$settings = $this->get_settings();

								return "{$settings['before']}Dynamic tag content";
							}
						}
					);

					return fn() => Plugin::$instance->dynamic_tags->unregister( 'dynamic-tag' );
				},
			],
			'transform image' => [
				'args' => [
					'prop_types' => [
						'image' => Image_Prop_Type::make()->default_url( 'https://example.com/default-image.jpg' ),
						'just_default_image' => Image_Prop_Type::make()->default_url( 'https://example.com/default-image-2.jpg' ),
						'only_url_image' => Image_Prop_Type::make()->default_url( 'https://example.com/default-image-3.jpg' ),
						'image_with_attachment' => Image_Prop_Type::make()->default('https://example.com/default-image-4.jpg' )
					],
					'settings' => [
						'image' => [
							'$$type' => 'image',
							'value' => [
								'size' => [ '$$type' => 'string', 'value' => 'medium' ],
							],
						],
						'only_url_image' => [
							'$$type' => 'image',
							'value' => [
								'src' => [
									'$$type' => 'image-src',
									'value' => [
										'id' => null,
										'url' => 'https://example.com/image.jpg',
									],
								],
								'size' => [ '$$type' => 'string', 'value' => 'medium' ],
							],
						],
						'image_with_attachment' => [
							'$$type' => 'image',
							'value' => [
								'src' => [
									'$$type' => 'image-src',
									'value' => [
										'id' => 123,
										'url' => null,
									],
								],
								'size' => [ '$$type' => 'string', 'value' => 'medium' ],
							],
						],
					],
					'result' => [
						'image' => [
							'src' => 'https://example.com/default-image.jpg',
							'alt' => '',
						],
						'just_default_image' => [
							'src' => 'https://example.com/default-image-2.jpg',
							'alt' => '',
						],
						'only_url_image' => [
							'src' => 'https://example.com/image.jpg',
							'alt' => '',
						],
						'image_with_attachment' => [
							'id' => 123,
							'src' => 'https://example.com/image.jpg',
							'width' => 100,
							'height' => 200,
							'srcset' => false,
							'sizes' => false,
							'alt' => '',
						],
					],
				],
				'arrange_cb' => function() {
					add_filter( 'wp_get_attachment_image_src', function() {
						return [
							'https://example.com/image.jpg',
							100,
							200,
						];
					} );
				},
			],
		];
	}

	public function test_get_props_schema__is_serializable() {
		// Arrange.
		remove_all_filters( 'elementor/atomic-widgets/props-schema' );

		$schema = [
			'_cssid' => String_Prop_Type::make(),

			'string_prop' => String_Prop_Type::make()
				->enum( [ 'value-a', 'value-b' ] )
				->default( 'value-a' ),

			'number_prop' => Number_Prop_Type::make()
				->default( 123 ),

			'boolean_prop' => Boolean_Prop_Type::make()
				->default( true ),

			'image_prop' => Image_Prop_Type::make()
				->default_url( 'https://example.com/image.jpg' )
				->default_size( 'full' ),

			'classes_prop' => Classes_Prop_Type::make(),
		];

		$widget = $this->make_mock_widget( [
			'props_schema' => $schema,
			'settings' => [],
		] );

		// Act.
		$json = json_decode( json_encode( $widget::get_props_schema() ), true );

		// Assert.
		$keys = [
			'_cssid', // will automatically be added as a common prop
			'string_prop',
			'number_prop',
			'boolean_prop',
			'image_prop',
			'classes_prop',
		];

		$this->assertEqualSets( $keys, array_keys( $json ) );

		foreach ( $keys as $key ) {
			// phpcs:ignore
			$this->assertEquals( $json[$key]['kind'], $schema[$key]::$KIND );
			$this->assertEquals( $json[$key]['key'], $schema[$key]::get_key() );
			$this->assertEquals( $json[$key]['default'], $schema[$key]->get_default() );
			$this->assertEquals( $json[$key]['settings'], $schema[$key]->get_settings() );
		}
	}

	public function test_get_props_schema() {
		// Arrange,
		$schema = [
			'string_prop' => String_Prop_Type::make()
				->enum( [ 'value-a', 'value-b' ] )
				->default( 'value-a' )
				->meta( Overridable_Prop_Type::ignore() ),
		];

		$widget = $this->make_mock_widget( [ 'props_schema' => $schema ] );

		$test_schema = $widget::get_props_schema();
		$test_schema = $this->filter_out_extra_fields( $test_schema );
		// Act & Assert.
		$this->assertSame( $schema, $test_schema );
	}

	public function test_get_atomic_controls__throws_when_control_inside_a_section_is_not_in_schema() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'controls' => [
				Section::make()->set_items( [
					Textarea_Control::bind_to( 'not-in-schema' )
				] )
			],
		] );

		// Expect.
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Prop `not-in-schema` is not defined in the schema of `test-widget`.' );

		// Act.
		$widget->get_atomic_controls();
	}

	public function test_get_atomic_controls__throws_when_top_level_control_is_not_in_schema() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'controls' => [
				Textarea_Control::bind_to( 'not-in-schema' ),
			],
		] );

		// Expect.
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Prop `not-in-schema` is not defined in the schema of `test-widget`.' );

		// Act.
		$widget->get_atomic_controls();
	}

	public function test_get_atomic_controls__throws_when_control_has_empty_bind() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'controls' => [
				Textarea_Control::bind_to( '' ),
			],
		] );

		// Expect.
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Control is missing a bound prop from the schema.' );

		// Act.
		$widget->get_atomic_controls();
	}

	public function test_get_atomic_controls() {
		// Arrange.
		$controls_definitions = [
			// Top-level control
			Textarea_Control::bind_to( 'text' ),

			// Control in section
			Section::make()->set_items( [
				Select_Control::bind_to( 'select' ),

				// Nested section
				Section::make()->set_items( [
					Textarea_Control::bind_to( 'nested-text' ),
				] ),
			] ),
		];

		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'text' => String_Prop_Type::make()->default( '' ),
				'select' => String_Prop_Type::make()->default( '' ),
				'nested-text' => String_Prop_Type::make()->default( '' ),
			],
			'controls' => $controls_definitions,
		] );

		// Act.
		$controls = $widget->get_atomic_controls();

		// Assert.
		$this->assertEquals( $controls_definitions, $controls );
	}

	public function test_get_atomic_controls__schema_validation__throws_for_non_prop_type() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'non_prop_type' => 'not-a-prop-type',
			],
		] );

		// Expect.
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Prop `non_prop_type` must be an instance of `Prop_Type`' );

		// Act.
		$widget->get_atomic_controls();
	}

	public function test_get_atomic_controls__supports_control_injections() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'prop-1' => String_Prop_Type::make()->default( '' ),
				'prop-2' => String_Prop_Type::make()->default( '' ),
				'prop-3' => String_Prop_Type::make()->default( '' ),
			],
			'controls' => [
				Section::make()
					->set_id( 'test-section-1')
					->set_items( [
						Textarea_Control::bind_to( 'prop-1' ),
					] ),

				Section::make()
					->set_id( 'test-section-2')
					->set_items( [
						Textarea_Control::bind_to( 'prop-2' ),
					] ),
			]
		] );

		add_filter( 'elementor/atomic-widgets/controls', function ( $controls ) {
			/** @var Section $second_section */
			$second_section = Collection::make( $controls )->find(
				fn( $control ) => $control instanceof Section && $control->get_id() === 'test-section-2'
			);

			$second_section->add_item(
				Textarea_Control::bind_to( 'prop-3' )
			);

			return $controls;
		} );

		// Act.
		$controls = $widget->get_atomic_controls();

		// Assert.
		$this->assertCount( 2, $controls[1]->get_items() );
		$this->assertEquals( Textarea_Control::bind_to( 'prop-3' ), $controls[1]->get_items()[1] );
	}

	public function test_get_data_for_save() {
		// Arrange.
		$widget_styles = [
			's-1234' => [
				'id' => 's-1234',
				'type' => 'class',
				'label' => 'my-class',
				'variants' => [
					[
						'props' => [
							'color' => [
								'$$type' => 'color',
								'value' => 'red',
							],
						],
						'meta' => [
							'breakpoint' => 'desktop',
							'state' => null,
						],
						'custom_css' => null,
					],
				],
			]
		];

		$widget_editor_settings = [
			'title' => 'My Custom Title',
		];

		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
				'number_prop' => Number_Prop_Type::make()->default( 0 ),
				'boolean_prop' => Boolean_Prop_Type::make()->default( false ),
				'in_schema_not_in_settings' => String_Prop_Type::make()->default( '' ),
				'not_a_prop_type' => 'not-a-prop-type',
			],
			'settings' => [
				'string_prop' => [ '$$type' => 'string', 'value' => 'valid-string' ],
				'number_prop' => [ '$$type' => 'number', 'value' => 123 ],
				'boolean_prop' => [ '$$type' => 'boolean', 'value' => true ],
				'not_in_schema' => [ '$$type' => 'string', 'value' => 'not-in-schema' ],
				'not_a_prop_type' => [ '$$type' => 'string', 'value' => 'not-a-prop-type' ],
			],
			'editor_settings' => $widget_editor_settings,
			'styles' => $widget_styles
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'string_prop' => [ '$$type' => 'string', 'value' => 'valid-string' ],
			'number_prop' => [ '$$type' => 'number', 'value' => 123 ],
			'boolean_prop' => [ '$$type' => 'boolean', 'value' => true ],
		], $data_for_save['settings'] );

		$this->assertSame( $widget_editor_settings, $data_for_save['editor_settings'] );

		$this->assertSame( $widget_styles, $data_for_save['styles'] );
	}

	public function test_get_data_for_save__sanitize_settings() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
				'number_prop' => Number_Prop_Type::make()->default( 0 ),
			],
			'settings' => [
				'string_prop' => [ '$$type' => 'string', 'value' => '<b>invalid HTML string</b>' ],
				'number_prop' => [ '$$type' => 'number', 'value' => '123' ],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'string_prop' => [ '$$type' => 'string', 'value' => 'invalid HTML string' ],
			'number_prop' => [ '$$type' => 'number', 'value' => 123 ],
		], $data_for_save['settings'] );
	}

	public function test_get_data_for_save__sanitize_editor_settings() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'title' => '<b>invalid HTML string</b>',
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'title' => 'invalid HTML string',
		], $data_for_save['editor_settings'] );
	}

	public function test_get_data_for_save__preserves_boolean_decorative_editor_setting() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'decorative' => true,
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'decorative' => true,
		], $data_for_save['editor_settings'] );
	}

	public function test_get_data_for_save__drops_editor_settings_outside_the_whitelist() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'title' => 'Hero',
				'grid_outline' => true,
				'decorative' => false,
				'unexpected' => true,
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'title' => 'Hero',
			'grid_outline' => true,
			'decorative' => false,
		], $data_for_save['editor_settings'] );
	}

	public function test_get_data_for_save__drops_non_boolean_decorative_editor_setting() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'decorative' => 'yes',
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'editor_settings', $data_for_save );
	}

	public function test_get_data_for_save__removes_editor_settings_on_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'title' => 6639,
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'editor_settings', $data_for_save );
	}

	public function test_get_data_for_save__keeps_valid_widget_markers() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'icon-button' ),
					'version' => 2,
					'values' => [ 'icon' => false ],
				],
				'part' => 'feature_icon',
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();
		$raw_data = $widget->get_raw_data();

		// Assert.
		$expected_widget = [
			'id' => Composite_Widget_Id::build( 'icon-button' ),
			'version' => 2,
			'values' => [ 'icon' => false ],
		];

		$this->assertSame( $expected_widget, $data_for_save['widget'] );
		$this->assertSame( 'feature_icon', $data_for_save['part'] );
		$this->assertSame( $expected_widget, $raw_data['widget'] );
		$this->assertSame( 'feature_icon', $raw_data['part'] );
	}

	public function test_get_data_for_save__omits_empty_widget_values() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'icon-button' ),
					'version' => 1,
					'values' => [],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'id' => Composite_Widget_Id::build( 'icon-button' ),
			'version' => 1,
		], $data_for_save['widget'] );
	}

	public function test_get_data_for_save__omits_markers_when_absent() {
		// Arrange.
		$widget = $this->make_mock_widget( [] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'widget', $data_for_save );
		$this->assertArrayNotHasKey( 'part', $data_for_save );
	}

	/**
	 * @dataProvider invalid_widget_marker_provider
	 */
	public function test_get_data_for_save__drops_invalid_widget_marker( $widget_marker ) {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [ 'widget' => $widget_marker ],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'widget', $data_for_save );
	}

	public function invalid_widget_marker_provider(): array {
		return [
			'not namespaced id' => [ [ 'id' => 'icon-button', 'version' => 1 ] ],
			'uppercase id' => [ [ 'id' => 'Elementor/Core/Icon-Button', 'version' => 1 ] ],
			'missing id' => [ [ 'version' => 1 ] ],
			'not an array' => [ Composite_Widget_Id::build( 'icon-button' ) ],
		];
	}

	/**
	 * @dataProvider invalid_widget_marker_version_provider
	 */
	public function test_get_data_for_save__defaults_an_invalid_widget_marker_version( array $widget_marker ) {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [ 'widget' => $widget_marker ],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();
		$raw_data = $widget->get_raw_data();

		// Assert.
		$expected_widget = [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => 1 ];

		$this->assertSame( $expected_widget, $data_for_save['widget'] );
		$this->assertSame( $expected_widget, $raw_data['widget'] );
	}

	public function invalid_widget_marker_version_provider(): array {
		return [
			'missing version' => [ [ 'id' => Composite_Widget_Id::build( 'icon-button' ) ] ],
			'version zero' => [ [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => 0 ] ],
			'negative version' => [ [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => -2 ] ],
			'string version' => [ [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => '1' ] ],
		];
	}

	public function test_get_data_for_save__keeps_unknown_widget_marker_keys() {
		// Arrange.
		$config = [
			'duration' => [
				'$$type' => 'size',
				'value' => [ 'size' => 3.5, 'unit' => 's' ],
			],
			'is_enabled' => true,
			'items' => [ 'first', 'second' ],
		];

		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'count-up' ),
					'version' => 3,
					'config' => $config,
					'future_key' => false,
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();
		$raw_data = $widget->get_raw_data();

		// Assert.
		$expected_widget = [
			'id' => Composite_Widget_Id::build( 'count-up' ),
			'version' => 3,
			'config' => $config,
			'future_key' => false,
		];

		$this->assertSame( $expected_widget, $data_for_save['widget'] );
		$this->assertSame( $expected_widget, $raw_data['widget'] );
	}

	public function test_get_data_for_save__sanitizes_unknown_widget_marker_keys() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'count-up' ),
					'version' => 1,
					'Bad Key!' => 'dropped',
					'object' => new \stdClass(),
					'null_value' => null,
					'empty' => [],
					'config' => [
						'label' => '<script>alert(1)</script>Total',
						'empty_value' => null,
						'Bad Key!' => 'dropped',
						'object' => new \stdClass(),
					],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'id' => Composite_Widget_Id::build( 'count-up' ),
			'version' => 1,
			'config' => [ 'label' => 'Total' ],
		], $data_for_save['widget'] );
	}

	public function test_get_data_for_save__drops_unknown_widget_marker_keys_over_the_depth_limit() {
		// Arrange.
		$at_limit = $this->make_nested_array( Widget_Markers::MAX_STRUCTURE_DEPTH );

		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'count-up' ),
					'version' => 1,
					'config' => [
						'kept_branch' => 'yes',
						'deep_branch' => $this->make_nested_array( Widget_Markers::MAX_STRUCTURE_DEPTH ),
					],
					'at_limit' => $at_limit,
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'id' => Composite_Widget_Id::build( 'count-up' ),
			'version' => 1,
			'at_limit' => $at_limit,
		], $data_for_save['widget'] );
	}

	public function test_get_unknown_keys_over_limits__returns_only_unknown_keys_over_a_limit() {
		// Arrange.
		$too_deep = $this->make_nested_array( Widget_Markers::MAX_STRUCTURE_DEPTH + 1 );

		$marker = [
			'id' => Composite_Widget_Id::build( 'count-up' ),
			'version' => 1,
			'values' => $too_deep,
			'too_deep' => $too_deep,
			'too_large' => [ 'blob' => str_repeat( 'a', Widget_Markers::MAX_STRUCTURE_BYTES ) ],
			'valid' => [ 'kept' => 'yes' ],
			'Bad Key!' => $too_deep,
		];

		// Act.
		$keys = Widget_Markers::get_unknown_keys_over_limits( $marker );

		// Assert.
		$this->assertSame( [ 'too_deep', 'too_large' ], $keys );
	}

	public function test_get_data_for_save__drops_unknown_widget_marker_keys_over_the_size_limit() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'count-up' ),
					'version' => 1,
					'config' => [ 'blob' => str_repeat( 'a', Widget_Markers::MAX_STRUCTURE_BYTES ) ],
					'small' => [ 'kept' => 'yes' ],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'id' => Composite_Widget_Id::build( 'count-up' ),
			'version' => 1,
			'small' => [ 'kept' => 'yes' ],
		], $data_for_save['widget'] );
	}

	public function test_get_data_for_save__removes_the_lock_from_parts() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'part' => 'feature_icon',
				'isLocked' => true,
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();
		$raw_data = $widget->get_raw_data();

		// Assert.
		$this->assertArrayNotHasKey( 'isLocked', $data_for_save );
		$this->assertTrue( $raw_data['isLocked'] );
	}

	public function test_get_data_for_save__keeps_the_lock_of_elements_that_are_not_parts() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [ 'isLocked' => true ],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertTrue( $data_for_save['isLocked'] );
	}

	/**
	 * @dataProvider invalid_part_provider
	 */
	public function test_get_data_for_save__drops_invalid_part( $part ) {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [ 'part' => $part ],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'part', $data_for_save );
	}

	public function invalid_part_provider(): array {
		return [
			'dash' => [ 'feature-icon' ],
			'leading digit' => [ '1title' ],
			'uppercase' => [ 'Title' ],
			'html' => [ '<b>title</b>' ],
			'empty' => [ '' ],
			'not a string' => [ [ 'title' ] ],
		];
	}

	public function test_get_data_for_save__keeps_slot_on_a_part() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'part' => 'tab_content',
				'slot' => true,
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertTrue( $data_for_save['slot'] );
	}

	/**
	 * @dataProvider invalid_slot_provider
	 */
	public function test_get_data_for_save__drops_invalid_slot( array $element_data ) {
		// Arrange.
		$widget = $this->make_mock_widget( [ 'element_data' => $element_data ] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'slot', $data_for_save );
	}

	public function invalid_slot_provider(): array {
		return [
			'without a part' => [ [ 'slot' => true ] ],
			'with an invalid part' => [ [ 'part' => 'Tab-Content', 'slot' => true ] ],
			'string value' => [ [ 'part' => 'tab_content', 'slot' => 'true' ] ],
			'false' => [ [ 'part' => 'tab_content', 'slot' => false ] ],
		];
	}

	public function test_get_data_for_save__sanitizes_widget_values() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'element_data' => [
				'widget' => [
					'id' => Composite_Widget_Id::build( 'pricing-card' ),
					'version' => 1,
					'values' => [
						'badge' => true,
						'label' => '<script>alert(1)</script>Sale',
						'Bad Key!' => 1,
						'apply_to_all_off' => [ 'feature_text' ],
						'object' => new \stdClass(),
						'nested' => [
							'level_2' => [
								'kept' => 'yes',
								'too_deep' => [ 'level_4' => 'dropped' ],
							],
						],
					],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertSame( [
			'badge' => true,
			'label' => 'Sale',
			'apply_to_all_off' => [ 'feature_text' ],
			'nested' => [ 'level_2' => [ 'kept' => 'yes' ] ],
		], $data_for_save['widget']['values'] );
	}

	public function test_get_data_for_save__skips_invalid_styles_meta_state_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [
				'string_prop' => [ '$$type' => 'string', 'value' => 'valid-string' ],
			],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'type' => 'class',
					'label' => 'my-class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => 'invalid-state',
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_meta_breakpoint_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [
				'string_prop' => [ '$$type' => 'string', 'value' => 'valid-string' ],
			],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'type' => 'class',
					'label' => 'my-class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => [ 'invalid-breakpoint' ],
								'state' => null,
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_id_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [
				'string_prop' => [
					'$$type' => 'string',
					'value' => 'valid-string'
				],
			],
			'styles' => [
				'1234' => [
					'id' => 12344,
					'type' => 'class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_type_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [
				'string_prop' => [
					'$$type' => 'string',
					'value' => 'valid-string'
				],
			],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'type' => 'invalid-type',
					'label' => 'my-class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_label_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [
				'string_prop' => [
					'$$type' => 'string',
					'value' => 'valid-string'
				]
			],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'type' => 'class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_variant_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'settings' => [],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'label' => 'Test',
					'type' => 'class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
						[
							'props' => [
								'padding' => [
									'$$type' => 'size',
									'value' => 'not-a-size',
								],
							],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => 'hover',
							],
						],
					],
				]
			]
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_with_element_context() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'editor_settings' => [
				'title' => 'Hero Section',
			],
			'props_schema' => [],
			'settings' => [],
			'styles' => [
				's-1234' => [
					'id' => 's-1234',
					'label' => 'hero-style',
					'type' => 'class',
					'variants' => [
						[
							'props' => [
								'gap' => [
									'$$type' => 'size',
									'value' => 'invalid-gap',
								],
							],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__skips_invalid_styles_and_saves_valid_styles() {
		// Arrange.
		$valid_style = [
			'id' => 's-valid',
			'type' => 'class',
			'label' => 'valid-class',
			'variants' => [
				[
					'props' => [],
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'custom_css' => null,
				],
			],
		];

		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'settings' => [],
			'styles' => [
				's-valid' => $valid_style,
				's-invalid' => [
					'id' => 's-invalid',
					'type' => 'invalid-type',
					'label' => 'invalid-class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayHasKey( 's-valid', $data_for_save['styles'] );
		$this->assertArrayNotHasKey( 's-invalid', $data_for_save['styles'] );
		$this->assertSame( $valid_style, $data_for_save['styles']['s-valid'] );
	}

	public function test_get_data_for_save__skips_all_invalid_styles() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [],
			'settings' => [],
			'styles' => [
				's-invalid-1' => [
					'id' => 's-invalid-1',
					'type' => 'invalid-type',
					'label' => 'invalid-class-1',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				],
				's-invalid-2' => [
					'id' => 's-invalid-2',
					'type' => 'class',
					'variants' => [
						[
							'props' => [],
							'meta' => [
								'breakpoint' => 'desktop',
								'state' => null,
							],
						],
					],
				],
			],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
	}

	public function test_get_data_for_save__logs_skipped_invalid_styles() {
		$debug_log_enabled = defined( 'WP_DEBUG_LOG' ) && WP_DEBUG_LOG;
		$debug_display_disabled = ! defined( 'WP_DEBUG_DISPLAY' ) || ! WP_DEBUG_DISPLAY;

		if ( ! $debug_log_enabled || ! $debug_display_disabled ) {
			$this->markTestSkipped( 'Requires WP_DEBUG_LOG enabled and WP_DEBUG_DISPLAY disabled.' );
		}

		$log_file = tempnam( sys_get_temp_dir(), 'elementor-atomic-log-' );
		$previous_log = ini_get( 'error_log' );
		ini_set( 'error_log', $log_file );

		try {
			$widget = $this->make_mock_widget( [
				'props_schema' => [],
				'settings' => [],
				'styles' => [
					's-invalid' => [
						'id' => 's-invalid',
						'type' => 'invalid-type',
						'label' => 'invalid-class',
						'variants' => [
							[
								'props' => [],
								'meta' => [
									'breakpoint' => 'desktop',
									'state' => null,
								],
							],
						],
					],
				],
			] );

			$widget->get_data_for_save();

			$log_contents = file_get_contents( $log_file );

			$this->assertStringContainsString(
				'Styles validation failed for style `s-invalid` (widget `1`)',
				$log_contents
			);
			$this->assertStringContainsString( 'type: missing_or_invalid', $log_contents );
		} finally {
			ini_set( 'error_log', $previous_log );
			@unlink( $log_file );
		}
	}

	public function test_get_data_for_save__omits_empty_root_props() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'string_prop' => String_Prop_Type::make()->default( '' ),
			],
			'settings' => [],
			'styles' => [],
			'editor_settings' => [],
			'interactions' => [],
		] );

		// Act.
		$data_for_save = $widget->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( 'settings', $data_for_save );
		$this->assertArrayNotHasKey( 'styles', $data_for_save );
		$this->assertArrayNotHasKey( 'editor_settings', $data_for_save );
		$this->assertArrayNotHasKey( 'interactions', $data_for_save );
	}

	public function test_get_data_for_save__throws_on_settings_validation_error() {
		// Arrange.
		$widget = $this->make_mock_widget( [
			'props_schema' => [
				'mock_prop_1' => String_Prop_Type::make()->default( '' ),
				'mock_prop_2' => Number_Prop_Type::make()->default( 0 ),
			],
			'settings' => [
				'mock_prop_1' => [ '$$type' => 'number', 'value' => 123 ],
				'mock_prop_2' => [ '$$type' => 'string', 'value' => 'not-a-number' ],
			],
		] );

		// Expect.
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Settings validation failed. mock_prop_1: invalid_value, mock_prop_2: invalid_value' );

		// Act.
		$widget->get_data_for_save();
	}

	/**
	 * @param array{controls: array, props_schema: array, settings: array} $options
	 */
	private function make_nested_array( int $levels ): array {
		$nested = [ 'leaf' => 'value' ];

		for ( $level = 1; $level < $levels; $level++ ) {
			$nested = [ 'child' => $nested ];
		}

		return $nested;
	}

	private function make_mock_widget( array $options ) {
		return new class( $options ) extends Atomic_Widget_Base {
			private static array $options;

			public function __construct( $options ) {
				static::$options = $options;

				parent::__construct( array_merge( [
					'id' => 1,
					'settings' => $options['settings'] ?? [],
					'styles' => $options['styles'] ?? [],
					'editor_settings' => $options['editor_settings'] ?? [],
					'elType' => 'widget',
					'widgetType' => 'test-widget',
				], $options['element_data'] ?? [] ), [] );
			}

			public static function get_element_type(): string {
				return 'test-widget';
			}

			protected function define_atomic_controls(): array {
				return static::$options['controls'] ?? [];
			}

			protected static function define_props_schema(): array {
				return static::$options['props_schema'] ?? [];
			}
		};
	}

	/**
	 * Remove extra fields that may be added by other modules
	 *
	 * @param array $data
	 * @return array
	 */
	private function filter_out_extra_fields( array $data ): array {
		unset( $data['_cssid'] );
		unset( $data['display-conditions'] );
		unset( $data['attributes'] );

		return $data;
	}
}
