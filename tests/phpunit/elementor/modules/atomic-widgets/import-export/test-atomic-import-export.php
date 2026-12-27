<?php

namespace Elementor\Testing\Modules\AtomicWidgets\ImportExport;

use Elementor\Core\DynamicTags\Manager as Dynamic_Tags_Manager;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Prop_Type;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Tags_Module;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Button\Atomic_Button;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Heading\Atomic_Heading;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Image\Atomic_Image;
use Elementor\Modules\AtomicWidgets\Elements\Flexbox\Flexbox;
use Elementor\Modules\AtomicWidgets\ImportExport\Atomic_Import_Export;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Image_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Classes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Image_Attachment_Id_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Image_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Image_Src_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\DynamicTags\Module as V1DynamicTags;
use Elementor\Plugin;
use Elementor\TemplateLibrary\Manager;
use Elementor\Testing\Modules\AtomicWidgets\DynamicTags\Mocks\Mock_Dynamic_Tag;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Spatie\Snapshots\MatchesSnapshots;
use Elementor\TemplateLibrary\Classes\Import_Images;

require_once __DIR__ . '/../dynamic-tags/mocks/mock-dynamic-tag.php';
require_once __DIR__ . '/../../interactions/utils.php';
require_once __DIR__ . '/../../composite-widgets/fixtures/composite-widget-id.php';

class Test_Atomic_Import_Export extends Elementor_Test_Base {
	use MatchesSnapshots;
	use \Interactions_Utils;

	private $old_templates_manager;
	private $original_dynamic_tags;

	public function set_up() {
		parent::set_up();

		$this->old_templates_manager = Plugin::$instance->templates_manager;
		$this->original_dynamic_tags = Plugin::$instance->dynamic_tags;

		remove_all_filters( 'elementor/template_library/sources/local/import/elements' );
		remove_all_filters( 'elementor/template_library/sources/local/export/elements' );
		remove_all_filters( 'elementor/document/element/replace_id' );
	}

	public function tear_down() {
		parent::tear_down();

		Plugin::$instance->templates_manager = $this->old_templates_manager;
		Plugin::$instance->dynamic_tags = $this->original_dynamic_tags;
	}

	public function test_on_export() {
		// Arrange.
		add_filter( 'wp_get_attachment_image_src', fn() => [ 'https://example.local/image.jpg' ] );

		( new Atomic_Import_Export() )->register_hooks();

		$image = Image_Prop_Type::generate( [
			'src' => Image_Src_Prop_Type::generate( [
				'id'  => Image_Attachment_Id_Prop_Type::generate( 1 ),
				'url' => null,
			] ),
			'size' => String_Prop_Type::generate( 'full' ),
		] );

		$data = [
			[
				'id' => 'test-container',
				'elType' => 'container',
				'elements' => [
					[
						'id' => 'test-image',
						'elType' => 'widget',
						'widgetType' => Atomic_Image::get_element_type(),
						'settings' => [
							'image' => array_merge(
								$image,
								[ 'disabled' => true ]
							),
							'classes' => Classes_Prop_Type::generate( [ 'test-class' ] ),
						],
						'styles' => [
							'test-style-id' => Style_Definition::make()
								->set_label( 'test' )
								->add_variant(
									Style_Variant::make()
										->add_prop(
											'background',
											Background_Prop_Type::generate( [
												'background-overlay' => Background_Overlay_Prop_Type::generate([
													Background_Image_Overlay_Prop_Type::generate([
														'image' => $image
													])
												])
											] )
										)
										->add_prop( 'color', Color_Prop_Type::generate( '#000000' ) )
								)
								->build( 'test-style-id' )
						],
					],
				]
			],
			[
				'id' => 'not-atomic',
				'elType' => 'widget',
				'widgetType' => 'image',
				'settings' => [
					'image' => $image,
					'some-other' => 'value',
				],
			],
		];

		// Act.
		$result = apply_filters( 'elementor/template_library/sources/local/export/elements', $data );

		// Assert.
		$this->assertMatchesSnapshot( $result );
	}

	public function test_on_import(  ) {
		// Arrange.
		$import_images_mock = $this->getMockBuilder( Import_Images::class )
			->setMethods( [ 'import' ] )
			->getMock();

		$import_images_mock->method( 'import' )->willReturn( [
			'id' => 20,
			'url' => 'https://example.local/image.jpg',
		] );

		$template_manager_mock = Plugin::$instance->templates_manager = $this->getMockBuilder( Manager::class )
			->setMethods( [ 'get_import_images_instance' ] )
			->getMock();

		$template_manager_mock->method( 'get_import_images_instance' )->willReturn( $import_images_mock );

		( new Atomic_Import_Export() )->register_hooks();

		$image = Image_Prop_Type::generate( [
			'src' => Image_Src_Prop_Type::generate( [
				'id'  => Image_Attachment_Id_Prop_Type::generate( 1 ),
				'url' => Url_Prop_Type::generate( 'https://example.local/image.jpg' ),
			] ),
			'size' => String_Prop_Type::generate( 'full' ),
		] );

		$data = [
			[
				'id' => 'test-container',
				'elType' => 'container',
				'elements' => [
					[
						'id' => 'test-image',
						'elType' => 'widget',
						'widgetType' => Atomic_Image::get_element_type(),
						'settings' => [
							'image' => array_merge(
								$image,
								[ 'disabled' => true ]
							),
							'classes' => Classes_Prop_Type::generate( [ 'test-class' ] ),
						],
						'styles' => [
							'test-style-id' => Style_Definition::make()
								->set_label( 'test' )
								->add_variant(
									Style_Variant::make()
										->add_prop(
											'background',
											Background_Prop_Type::generate( [
												'background-overlay' => Background_Overlay_Prop_Type::generate([
													Background_Image_Overlay_Prop_Type::generate([
														'image' => $image
													])
												])
											] )
										)
										->add_prop( 'color', Color_Prop_Type::generate( '#000000' ) )
								)
								->build( 'test-style-id' )
						],
					],
				]
			],
			[
				'id' => 'not-atomic',
				'elType' => 'widget',
				'widgetType' => 'image',
				'settings' => [
					'image' => $image,
					'some-other' => 'value',
				],
			],
		];

		// Expect.
		$import_images_mock->expects($this->exactly(2))->method('import');

		// Act.
		$result = apply_filters( 'elementor/template_library/sources/local/import/elements', $data );

		// Assert.
		$this->assertMatchesSnapshot( $result );
	}

	public function test_replace_ids() {
		// Arrange.
		( new Atomic_Import_Export() )->register_hooks();

		$data = [
			'id' => 'test-id',
			'elType' => 'widget',
			'widgetType' => Atomic_Heading::get_element_type(),
			'styles' => [
				'e-test-id-1' => [
					'id' => 'e-test-style-1',
				],
				'e-test-id-2' => [
					'id' => 'e-test-style-2',
				],
			],
			'settings' => [
				'classes' => Classes_Prop_Type::generate( [ 'e-test-id-1', 'some-other-class' ] ),
				'title' => String_Prop_Type::generate( 'Test' ),
			],
		];

		// Act.
		$data['id'] = 'modified-id';

		$result = apply_filters( 'elementor/document/element/replace_id', $data );

		// Assert.
		$style_ids = array_keys( $result['styles'] );

		$this->assertCount( 2, $style_ids );
		$this->assertMatchesRegularExpression( '/^e-modified-id-[a-z0-9]{7}$/', $style_ids[0] );
		$this->assertMatchesRegularExpression( '/^e-modified-id-[a-z0-9]{7}$/', $style_ids[1] );

		$this->assertEqualSets( [
			'id' => 'modified-id',
			'elType' => 'widget',
			'widgetType' => Atomic_Heading::get_element_type(),
			'styles' => [
				$style_ids[0] => [
					'id' => $style_ids[0],
				],
				$style_ids[1] => [
					'id' => $style_ids[1],
				],
			],
			'settings' => [
				'classes' => Classes_Prop_Type::generate( [ $style_ids[0], 'some-other-class' ] ),
				'title' => String_Prop_Type::generate( 'Test' ),
			],
		], $result );
	}

	public function test_template_export_import__keeps_widget_markers() {
		// Arrange.
		( new Atomic_Import_Export() )->register_hooks();

		$source = Plugin::$instance->templates_manager->get_source( 'local' );
		$process_content = new \ReflectionMethod( $source, 'process_export_import_content' );
		$process_content->setAccessible( true );
		$replace_ids = new \ReflectionMethod( $source, 'replace_elements_ids' );
		$replace_ids->setAccessible( true );

		$widget_marker = [
			'id' => Composite_Widget_Id::build( 'icon-button' ),
			'version' => 1,
			'values' => [ 'icon' => true ],
		];

		$content = [
			[
				'id' => 'root-id',
				'elType' => Flexbox::get_element_type(),
				'widget' => $widget_marker,
				'part' => 'root',
				'settings' => [],
				'elements' => [
					[
						'id' => 'heading-id',
						'elType' => 'widget',
						'widgetType' => Atomic_Heading::get_element_type(),
						'part' => 'label',
						'settings' => [
							'title' => Escaped_Html_Prop_Type::generate( 'Click me' ),
						],
						'elements' => [],
					],
				],
			],
		];

		// Act.
		$exported = $process_content->invoke( $source, $content, 'on_export' );
		$imported = $process_content->invoke( $source, $replace_ids->invoke( $source, $exported ), 'on_import' );
		$saved = Plugin::$instance->elements_manager->create_element_instance( $imported[0] )->get_data_for_save();

		// Assert.
		$this->assertNotSame( 'root-id', $saved['id'] );
		$this->assertSame( $widget_marker, $saved['widget'] );
		$this->assertSame( 'root', $saved['part'] );
		$this->assertSame( 'label', $saved['elements'][0]['part'] );
		$this->assertArrayNotHasKey( 'widget', $saved['elements'][0] );
	}

	public function test_on_export__dynamic_tag_includes_group() {
		// Arrange.
		Plugin::$instance->dynamic_tags = new Dynamic_Tags_Manager();
		remove_all_actions( 'elementor/dynamic_tags/register_tags' );
		remove_all_actions( 'elementor/dynamic_tags/register' );

		$dynamic_tag = new Mock_Dynamic_Tag();
		Plugin::$instance->dynamic_tags->register( $dynamic_tag );
		Dynamic_Tags_Module::fresh();

		( new Atomic_Import_Export() )->register_hooks();

		$dynamic_value_without_group = Dynamic_Prop_Type::generate( [
			'name' => 'mock-dynamic-tag',
			'settings' => [],
		] );

		$data = [
			[
				'id' => 'test-container',
				'elType' => 'container',
				'elements' => [
					[
						'id' => 'test-button',
						'elType' => 'widget',
						'widgetType' => Atomic_Button::get_element_type(),
						'settings' => [
							'text' => $dynamic_value_without_group,
							'classes' => Classes_Prop_Type::generate( [ 'test-class' ] ),
						],
						'styles' => [],
					],
				],
			],
		];

		// Act.
		$result = apply_filters( 'elementor/template_library/sources/local/export/elements', $data );

		// Assert.
		$exported_text = $result[0]['elements'][0]['settings']['text'];

		$this->assertEquals( 'dynamic', $exported_text['$$type'] );
		$this->assertEquals( 'mock-dynamic-tag', $exported_text['value']['name'] );
		$this->assertArrayHasKey( 'group', $exported_text['value'] );
		$this->assertEquals( V1DynamicTags::BASE_GROUP, $exported_text['value']['group'] );
	}

	public function test_on_import__dynamic_tag_adds_group_from_registry() {
		// Arrange.
		Plugin::$instance->dynamic_tags = new Dynamic_Tags_Manager();
		remove_all_actions( 'elementor/dynamic_tags/register_tags' );
		remove_all_actions( 'elementor/dynamic_tags/register' );

		$dynamic_tag = new Mock_Dynamic_Tag();
		Plugin::$instance->dynamic_tags->register( $dynamic_tag );
		Dynamic_Tags_Module::fresh();

		( new Atomic_Import_Export() )->register_hooks();

		$dynamic_value_without_group = [
			'$$type' => 'dynamic',
			'value' => [
				'name' => 'mock-dynamic-tag',
				'settings' => [],
			],
		];

		$data = [
			[
				'id' => 'test-container',
				'elType' => 'container',
				'elements' => [
					[
						'id' => 'test-button',
						'elType' => 'widget',
						'widgetType' => Atomic_Button::get_element_type(),
						'settings' => [
							'text' => $dynamic_value_without_group,
							'classes' => Classes_Prop_Type::generate( [ 'test-class' ] ),
						],
						'styles' => [],
					],
				],
			],
		];

		// Act.
		$result = apply_filters( 'elementor/template_library/sources/local/import/elements', $data );

		// Assert.
		$imported_text = $result[0]['elements'][0]['settings']['text'];

		$this->assertEquals( 'dynamic', $imported_text['$$type'] );
		$this->assertEquals( 'mock-dynamic-tag', $imported_text['value']['name'] );
		$this->assertArrayHasKey( 'group', $imported_text['value'] );
		$this->assertEquals( V1DynamicTags::BASE_GROUP, $imported_text['value']['group'] );
	}

	public function test_on_import__dynamic_tag_preserves_existing_group() {
		// Arrange.
		Plugin::$instance->dynamic_tags = new Dynamic_Tags_Manager();
		remove_all_actions( 'elementor/dynamic_tags/register_tags' );
		remove_all_actions( 'elementor/dynamic_tags/register' );

		$dynamic_tag = new Mock_Dynamic_Tag();
		Plugin::$instance->dynamic_tags->register( $dynamic_tag );
		Dynamic_Tags_Module::fresh();

		( new Atomic_Import_Export() )->register_hooks();

		$dynamic_value_with_group = [
			'$$type' => 'dynamic',
			'value' => [
				'name' => 'mock-dynamic-tag',
				'group' => 'custom-group',
				'settings' => [],
			],
		];

		$data = [
			[
				'id' => 'test-container',
				'elType' => 'container',
				'elements' => [
					[
						'id' => 'test-button',
						'elType' => 'widget',
						'widgetType' => Atomic_Button::get_element_type(),
						'settings' => [
							'text' => $dynamic_value_with_group,
							'classes' => Classes_Prop_Type::generate( [ 'test-class' ] ),
						],
						'styles' => [],
					],
				],
			],
		];

		// Act.
		$result = apply_filters( 'elementor/template_library/sources/local/import/elements', $data );

		// Assert.
		$imported_text = $result[0]['elements'][0]['settings']['text'];

		$this->assertEquals( 'dynamic', $imported_text['$$type'] );
		$this->assertEquals( 'mock-dynamic-tag', $imported_text['value']['name'] );
		$this->assertEquals( 'custom-group', $imported_text['value']['group'] );
	}

	public function test_export_import__keeps_code_effect_with_every_option() {
		// Arrange.
		( new Atomic_Import_Export() )->register_hooks();

		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['code_effect'] = $this->create_code_effect(
			[
				$this->create_code_effect_option(),
				$this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => 'Second option' ] ] ),
			],
			1
		);

		$item = $this->create_interaction_item( 'code-effect-item', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		$data = [
			[
				'id' => 'test-container',
				'elType' => Flexbox::get_element_type(),
				'settings' => [],
				'styles' => [],
				'interactions' => $this->create_interactions_list_array( [ $item ] ),
				'elements' => [],
			],
		];

		// Act.
		$exported = apply_filters( 'elementor/template_library/sources/local/export/elements', $data );
		$imported = apply_filters( 'elementor/template_library/sources/local/import/elements', $exported );

		// Assert.
		$expected_code_effect = $animation['value']['code_effect'];

		foreach ( [ $exported, $imported ] as $result ) {
			$code_effect = $result[0]['interactions']['items'][0]['value']['animation']['value']['code_effect'];

			$this->assertEquals( $expected_code_effect, $code_effect );
		}
	}
}
