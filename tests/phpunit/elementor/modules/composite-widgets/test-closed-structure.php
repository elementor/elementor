<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/closed-structure-factory.php';
require_once __DIR__ . '/fixtures/composite-widget-id.php';

class Test_Closed_Structure extends Elementor_Test_Base {
	const REGISTERED_WIDGET_ID = Closed_Structure_Factory::WIDGET_ID;
	const UNKNOWN_WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'missing';

	private Closed_Structure $closed_structure;

	public function setUp(): void {
		parent::setUp();

		$this->closed_structure = Closed_Structure_Factory::make();
	}

	/**
	 * @dataProvider closed_elements_provider
	 */
	public function test_is_element_locked__locks_elements_under_a_registered_widget_root( string $element_id ) {
		// Act.
		$result = $this->closed_structure->is_element_locked( $this->tree(), $element_id );

		// Assert.
		$this->assertTrue( $result );
	}

	public function closed_elements_provider(): array {
		return [
			'a part' => [ 'label' ],
			'the slot itself' => [ 'slot' ],
			'a part of a nested widget inside a slot' => [ 'nested-part' ],
		];
	}

	/**
	 * @dataProvider open_elements_provider
	 */
	public function test_is_element_locked__leaves_roots_slot_content_and_unknown_widgets_unlocked( string $element_id ) {
		// Act.
		$result = $this->closed_structure->is_element_locked( $this->tree(), $element_id );

		// Assert.
		$this->assertFalse( $result );
	}

	public function open_elements_provider(): array {
		return [
			'the widget root' => [ 'root' ],
			'slot content' => [ 'slot-child' ],
			'a nested widget root inside a slot' => [ 'nested-root' ],
			'a part of a widget whose definition is not registered' => [ 'unknown-part' ],
			'an element that does not exist' => [ 'missing' ],
		];
	}

	public function test_is_insertion_locked__locks_the_root_and_leaves_the_slot_and_the_document_open() {
		// Arrange.
		$tree = $this->tree();

		// Act & Assert.
		$this->assertTrue( $this->closed_structure->is_insertion_locked( $tree, 'root' ) );
		$this->assertTrue( $this->closed_structure->is_insertion_locked( $tree, 'label' ) );
		$this->assertFalse( $this->closed_structure->is_insertion_locked( $tree, 'slot' ) );
		$this->assertFalse( $this->closed_structure->is_insertion_locked( $tree, Closed_Structure::DOCUMENT_ROOT_ID ) );
	}

	public function test_sync_locks__locks_parts_the_guard_closes_and_unlocks_the_rest() {
		// Arrange.
		$tree = $this->lock_every_part( $this->tree() );

		// Act.
		$synced = $this->closed_structure->sync_locks( $tree );

		// Assert.
		$this->assertSame( [ 'label', 'slot', 'nested-part' ], $this->collect_locked_ids( $synced ) );
	}

	public function test_sync_locks__leaves_elements_without_a_part_untouched() {
		// Arrange.
		$tree = $this->tree();
		$tree[0]['elements'][1]['elements'][0]['isLocked'] = true;

		// Act.
		$synced = $this->closed_structure->sync_locks( $tree );

		// Assert.
		$this->assertTrue( $synced[0]['elements'][1]['elements'][0]['isLocked'] );
	}

	public function test_contains_widget_root__finds_a_nested_marker() {
		// Arrange.
		$page = [
			[
				'id' => 'section',
				'elType' => 'e-flexbox',
				'elements' => $this->tree(),
			],
		];

		// Act & Assert.
		$this->assertTrue( Closed_Structure::contains_widget_root( $page ) );
		$this->assertFalse( Closed_Structure::contains_widget_root( [ [ 'id' => 'plain', 'elType' => 'e-flexbox' ] ] ) );
	}

	public function test_get_structure_edit_error__lets_repeater_items_change_within_their_list_and_range() {
		// Arrange.
		$tree = $this->list_tree( 2 );

		// Act.
		$results = [
			'delete' => $this->closed_structure->get_structure_edit_error( $tree, 'delete', 'item-0' ),
			'duplicate' => $this->closed_structure->get_structure_edit_error( $tree, 'duplicate', 'item-0' ),
			'move' => $this->closed_structure->get_structure_edit_error( $tree, 'move', 'item-1', 'items' ),
		];

		// Assert.
		$this->assertSame( [ 'delete' => null, 'duplicate' => null, 'move' => null ], $results );
	}

	public function test_get_structure_edit_error__rejects_item_edits_outside_the_range_or_the_list() {
		// Arrange.
		$at_min = $this->list_tree( Closed_Structure_Factory::LIST_MIN_ITEMS );
		$at_max = $this->list_tree( Closed_Structure_Factory::LIST_MAX_ITEMS );

		// Act.
		$delete = $this->closed_structure->get_structure_edit_error( $at_min, 'delete', 'item-0' );
		$duplicate = $this->closed_structure->get_structure_edit_error( $at_max, 'duplicate', 'item-0' );
		$move = $this->closed_structure->get_structure_edit_error( $at_max, 'move', 'item-0', 'list-root' );

		// Assert.
		$this->assertSame( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $delete->get_error_code() );
		$this->assertSame( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $duplicate->get_error_code() );
		$this->assertSame( Closed_Structure::ERROR_CODE, $move->get_error_code() );
	}

	public function test_get_structure_edit_error__keeps_other_parts_closed() {
		// Act.
		$item_title = $this->closed_structure->get_structure_edit_error( $this->list_tree( 2 ), 'delete', 'item-title-0' );
		$part = $this->closed_structure->get_structure_edit_error( $this->tree(), 'duplicate', 'label' );

		// Assert.
		$this->assertSame( Closed_Structure::ERROR_CODE, $item_title->get_error_code() );
		$this->assertSame( Closed_Structure::ERROR_CODE, $part->get_error_code() );
	}

	public function test_get_structure_edit_error__keeps_repeater_items_closed_to_unknown_actions() {
		// Act.
		$error = $this->closed_structure->get_structure_edit_error( $this->list_tree( 2 ), 'replace', 'item-0' );

		// Assert.
		$this->assertSame( Closed_Structure::ERROR_CODE, $error->get_error_code() );
	}

	public function test_get_repeater_item_ids__maps_each_item_root_to_its_repeater() {
		// Act.
		$item_ids = $this->closed_structure->get_repeater_item_ids( array_merge( $this->tree(), $this->list_tree( 2 ) ) );

		// Assert.
		$this->assertSame( [ 'item-0' => 'items', 'item-1' => 'items' ], $item_ids );
	}

	private function list_tree( int $item_count ): array {
		$items = array_map( fn ( int $index ) => [
			'id' => "item-{$index}",
			'elType' => 'e-flexbox',
			'part' => 'item',
			'elements' => [
				[ 'id' => "item-title-{$index}", 'elType' => 'widget', 'widgetType' => 'e-heading', 'part' => 'item_title' ],
			],
		], range( 0, $item_count - 1 ) );

		return [
			[
				'id' => 'list-root',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => [ 'id' => Closed_Structure_Factory::LIST_WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[
						'id' => 'items',
						'elType' => 'e-flexbox',
						'part' => 'items',
						'elements' => $items,
					],
				],
			],
		];
	}

	private function lock_every_part( array $elements ): array {
		return array_map( function ( array $element ) {
			if ( isset( $element['part'] ) ) {
				$element['isLocked'] = true;
			}

			$element['elements'] = $this->lock_every_part( $element['elements'] ?? [] );

			return $element;
		}, $elements );
	}

	private function collect_locked_ids( array $elements ): array {
		$ids = [];

		foreach ( $elements as $element ) {
			if ( ! empty( $element['isLocked'] ) ) {
				$ids[] = $element['id'];
			}

			$ids = array_merge( $ids, $this->collect_locked_ids( $element['elements'] ?? [] ) );
		}

		return $ids;
	}

	private function tree(): array {
		return [
			[
				'id' => 'root',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => [ 'id' => self::REGISTERED_WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[ 'id' => 'label', 'elType' => 'widget', 'widgetType' => 'e-paragraph', 'part' => 'label' ],
					[
						'id' => 'slot',
						'elType' => 'e-flexbox',
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[ 'id' => 'slot-child', 'elType' => 'e-flexbox' ],
							[
								'id' => 'nested-root',
								'elType' => 'e-flexbox',
								'part' => 'root',
								'widget' => [ 'id' => self::REGISTERED_WIDGET_ID, 'version' => 1 ],
								'elements' => [
									[ 'id' => 'nested-part', 'elType' => 'widget', 'widgetType' => 'e-svg', 'part' => 'icon' ],
								],
							],
						],
					],
				],
			],
			[
				'id' => 'unknown-root',
				'elType' => 'e-flexbox',
				'part' => 'root',
				'widget' => [ 'id' => self::UNKNOWN_WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[ 'id' => 'unknown-part', 'elType' => 'widget', 'widgetType' => 'e-heading', 'part' => 'label' ],
				],
			],
		];
	}
}
