<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Structure_Lock;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/composite-widget-id.php';

class Test_Widget_Instance_Factory extends Elementor_Test_Base {
	const ICON_BUTTON_PATH = __DIR__ . '/fixtures/icon-button.json';
	const PRICING_CARD_PATH = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/pricing-card.json';
	const GLOBAL_CLASS_ID = 'g-123abc';
	const ICON_BUTTON_MARKER = [
		'id' => Composite_Widget_Id::CORE_PREFIX . 'icon-button',
		'version' => 1,
		'values' => [ 'presets' => [ 'button_style' => 'filled' ] ],
	];

	private Widget_Instance_Factory $instance_factory;

	public function setUp(): void {
		parent::setUp();

		$this->instance_factory = new Widget_Instance_Factory();
	}

	public function test_create__gives_every_element_a_new_unique_id() {
		// Act.
		$instance = $this->instance_factory->create( $this->read_icon_button() );

		// Assert.
		$ids = array_column( $this->flatten( $instance ), 'id' );

		$this->assertCount( 3, $ids );
		$this->assertCount( 3, array_unique( array_filter( $ids ) ) );
	}

	public function test_create__adds_no_local_styles_and_keeps_global_class_references() {
		// Arrange.
		$definition = $this->read_icon_button();
		$definition['template']['settings']['classes'] = [
			'$$type' => 'classes',
			'value' => [ self::GLOBAL_CLASS_ID ],
		];

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		foreach ( $this->flatten( $instance ) as $element ) {
			$this->assertEmpty( $element['styles'] ?? [] );
		}

		$this->assertSame( [ self::GLOBAL_CLASS_ID ], $instance['settings']['classes']['value'] );
	}

	public function test_create__stamps_the_widget_marker_with_preset_defaults_on_the_root_only() {
		// Act.
		$instance = $this->instance_factory->create( $this->read_icon_button() );

		// Assert.
		$this->assertSame( self::ICON_BUTTON_MARKER, $instance['widget'] );

		foreach ( $instance['elements'] as $child ) {
			$this->assertArrayNotHasKey( 'widget', $child );
		}
	}

	public function test_create__omits_values_for_a_definition_without_presets() {
		// Arrange.
		$definition = $this->read_icon_button();
		unset( $definition['style']['sections'] );

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		$this->assertSame( [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => 1 ], $instance['widget'] );
	}

	public function test_create__locks_every_part_except_the_root() {
		// Act.
		$instance = $this->instance_factory->create( $this->read_icon_button() );

		// Assert.
		$this->assertArrayNotHasKey( 'isLocked', $instance );
		$this->assertSame( [ 'root', 'icon', 'label' ], array_column( $this->flatten( $instance ), 'part' ) );

		foreach ( $instance['elements'] as $part ) {
			$this->assertTrue( $part['isLocked'] );
		}
	}

	public function test_create__locks_the_structure_of_the_root_only() {
		// Act.
		$instance = $this->instance_factory->create( $this->read_icon_button() );

		// Assert.
		$this->assertTrue( $instance[ Structure_Lock::KEY ] );

		foreach ( $this->flatten( $instance['elements'][0] ) as $part ) {
			$this->assertArrayNotHasKey( Structure_Lock::KEY, $part );
		}
	}

	public function test_create__keeps_slots_and_leaves_slot_content_unlocked() {
		// Arrange.
		$definition = $this->read_icon_button();
		$definition['template']['elements'][] = [
			'elType' => 'e-div-block',
			'part' => 'content',
			'slot' => true,
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'e-heading' ],
			],
		];

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		$slot = $instance['elements'][2];

		$this->assertTrue( $slot['slot'] );
		$this->assertTrue( $slot['isLocked'] );
		$this->assertArrayNotHasKey( 'isLocked', $slot['elements'][0] );
	}

	public function test_create_item__gives_new_ids_locks_parts_and_leaves_out_removed_parts() {
		// Arrange.
		$prototype = [
			'elType' => 'e-flexbox',
			'part' => 'item',
			'elements' => [
				[ 'elType' => 'widget', 'widgetType' => 'e-heading', 'part' => 'item_title' ],
				[ 'elType' => 'widget', 'widgetType' => 'e-svg', 'part' => 'item_icon', 'removed' => true ],
			],
		];

		// Act.
		$first = $this->instance_factory->create_item( $prototype );
		$second = $this->instance_factory->create_item( $prototype );

		// Assert.
		$this->assertSame( [ 'item', 'item_title' ], array_column( $this->flatten( $first ), 'part' ) );
		$this->assertSame( [ true, true ], array_column( $this->flatten( $first ), 'isLocked' ) );
		$this->assertNotSame( $first['id'], $second['id'] );
	}

	public function test_create__leaves_out_removed_parts_and_the_parts_inside_them() {
		// Arrange.
		$definition = $this->read_icon_button();
		$definition['template']['elements'][] = [
			'elType' => 'e-div-block',
			'part' => 'content',
			'slot' => true,
			'removed' => true,
		];
		$definition['template']['elements'][] = [
			'elType' => 'e-div-block',
			'part' => 'panel',
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'part' => 'note',
					'removed' => true,
				],
			],
		];

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		$this->assertSame( [ 'icon', 'label', 'panel' ], array_column( $instance['elements'], 'part' ) );
		$this->assertSame( [], $instance['elements'][2]['elements'] );
		$this->assertNotContains( true, array_column( $this->flatten( $instance ), 'removed' ) );
		$this->assertSame( 'content', $definition['template']['elements'][2]['part'] );
	}

	public function test_create__copies_layer_names_and_decorative_onto_each_part() {
		// Arrange.
		$definition = $this->read_icon_button();
		$definition['template']['elements'][1]['editor_settings'] = [ 'title' => 'Button label' ];
		$definition['template']['elements'][] = [
			'elType' => 'e-div-block',
			'part' => 'glow',
			'editor_settings' => [ 'decorative' => true ],
		];

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		[ $icon, $label, $glow ] = $instance['elements'];

		$this->assertArrayNotHasKey( 'editor_settings', $icon );
		$this->assertSame( [ 'title' => 'Button label' ], $label['editor_settings'] );
		$this->assertSame( [ 'decorative' => true ], $glow['editor_settings'] );
	}

	public function test_create__drops_the_template_layer_name_of_a_slot() {
		// Arrange.
		$definition = $this->read_icon_button();
		$definition['template']['elements'][] = [
			'elType' => 'e-div-block',
			'part' => 'content',
			'slot' => true,
			'editor_settings' => [
				'title' => 'content-panel',
				'decorative' => true,
			],
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'editor_settings' => [ 'title' => 'Slot heading' ],
				],
			],
		];

		// Act.
		$instance = $this->instance_factory->create( $definition );

		// Assert.
		$slot = $instance['elements'][2];

		$this->assertSame( [ 'decorative' => true ], $slot['editor_settings'] );
		$this->assertSame( [ 'title' => 'Slot heading' ], $slot['elements'][0]['editor_settings'] );
	}

	public function test_create__does_not_mutate_the_definition() {
		// Arrange.
		$definition = $this->read_icon_button();
		$original = $definition;

		// Act.
		$this->instance_factory->create( $definition );

		// Assert.
		$this->assertSame( $original, $definition );
	}

	public function test_create__markers_survive_a_document_save_and_locks_do_not() {
		// Arrange.
		$this->act_as_admin();
		$definition = $this->read_icon_button();
		// The e-svg default URL fails validation where assets are served from file://.
		$definition['template']['elements'][0]['widgetType'] = 'e-heading';
		$instance = $this->instance_factory->create( $definition );
		$post = $this->factory()->create_and_get_custom_post( [] );
		$document = Plugin::$instance->documents->get( $post->ID );

		// Act.
		$document->save( [ 'elements' => [ $instance ] ] );

		// Assert.
		$saved = Plugin::$instance->documents->get( $post->ID, false )->get_elements_data()[0];

		$this->assertSame( $instance['id'], $saved['id'] );
		$this->assertSame( self::ICON_BUTTON_MARKER, $saved['widget'] );
		$this->assertSame( 'root', $saved['part'] );
		$this->assertArrayNotHasKey( 'isLocked', $saved );
		$this->assertTrue( $saved[ Structure_Lock::KEY ] );
		$this->assertSame( [ 'icon', 'label' ], array_column( $saved['elements'], 'part' ) );
		$this->assertSame( [], array_column( $saved['elements'], 'isLocked' ) );
	}

	public function test_create__resizes_a_repeater_list_with_locked_prototype_copies() {
		// Arrange.
		$pricing_card = wp_json_file_decode( self::PRICING_CARD_PATH, [ 'associative' => true ] );

		// Act.
		$shorter = $this->instance_factory->create( $pricing_card, [ 'features' => 1 ] );
		$longer = $this->instance_factory->create( $pricing_card, [ 'features' => 4 ] );

		// Assert.
		$longer_items = $longer['elements'][3]['elements'];
		$longer_ids = array_column( $this->flatten( $longer ), 'id' );

		$this->assertSame( [ 'Unlimited sites' ], $this->get_feature_texts( $shorter ) );
		$this->assertSame( [ 'Unlimited sites', 'Priority support', 'Unlimited sites', 'Unlimited sites' ], $this->get_feature_texts( $longer ) );
		$this->assertSame( [ true, true, true, true ], array_column( $longer_items, 'isLocked' ) );
		$this->assertSame( $longer_ids, array_unique( $longer_ids ) );
	}

	private function get_feature_texts( array $instance ): array {
		return array_map( fn ( array $item ) => $item['elements'][1]['settings']['paragraph']['value'], $instance['elements'][3]['elements'] );
	}

	private function read_icon_button(): array {
		return wp_json_file_decode( self::ICON_BUTTON_PATH, [ 'associative' => true ] );
	}

	private function flatten( array $element ): array {
		$children = array_map( [ $this, 'flatten' ], $element['elements'] ?? [] );

		return array_merge( [ $element ], ...$children );
	}
}
