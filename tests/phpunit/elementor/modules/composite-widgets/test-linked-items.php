<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\ClosedStructure\Linked_Items;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Repeater_Item_Edits;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/closed-structure-factory.php';

class Test_Linked_Items extends TestCase {
	public function test_get_ids__pairs_items_by_position_in_both_directions() {
		// Arrange.
		$root = $this->root( [ 't0', 't1', 't2' ], [ 'p0', 'p1' ] );

		// Act & Assert.
		$this->assertSame( [ 'panels' => 'p1' ], $this->get_ids( $root, 't1' ) );
		$this->assertSame( [ 'tabs' => 't0' ], $this->get_ids( $root, 'p0' ) );
		$this->assertSame( [], $this->get_ids( $root, 't2' ) );
		$this->assertSame( [], $this->get_ids( $root, 'tab_list' ) );
	}

	public function test_get_leader_item__gives_the_item_that_limits_apply_to() {
		// Arrange.
		$definition = Closed_Structure_Factory::tabs_definition();
		$root = $this->root( [ 't0' ], [ 'p0', 'p1' ] );
		$panel_area = $root['elements'][1];
		$find = fn ( int $index ) => Repeater_Item_Edits::find_item( [ $root, $panel_area, $panel_area['elements'][ $index ] ], $definition );

		// Act.
		$paired = Linked_Items::get_leader_item( $root, $definition, $find( 0 ) );
		$unpaired = Linked_Items::get_leader_item( $root, $definition, $find( 1 ) );

		// Assert.
		$this->assertSame( 't0', $paired['element']['id'] );
		$this->assertSame( 'tabs', $paired['entry']['repeater'] );
		$this->assertSame( 'tab_list', $paired['container']['id'] );
		$this->assertNull( $unpaired );
	}

	public function test_get_move__targets_the_same_item_position_around_other_children() {
		// Arrange: t2 was already moved to the front, and the panel area starts with a heading.
		$root = $this->root( [ 't2', 't0', 't1' ], [ 'p0', 'p1', 'p2' ] );
		array_unshift( $root['elements'][1]['elements'], [ 'id' => 'heading', 'part' => 'panels_title' ] );

		// Act.
		$move = Linked_Items::get_move( $root, Closed_Structure_Factory::tabs_definition(), 't2', 'p2' );

		// Assert.
		$this->assertSame( [ 'new_parent_id' => 'panel_area', 'index' => 1 ], $move );
	}

	public function test_get_move__puts_an_item_last_when_the_position_is_past_the_end() {
		// Arrange.
		$root = $this->root( [ 't1', 't2', 't0' ], [ 'p0', 'p1' ] );

		// Act.
		$move = Linked_Items::get_move( $root, Closed_Structure_Factory::tabs_definition(), 't0', 'p0' );

		// Assert.
		$this->assertSame( [ 'new_parent_id' => 'panel_area', 'index' => 1 ], $move );
	}

	private function get_ids( array $root, string $item_id ): array {
		return Linked_Items::get_ids( $root, Closed_Structure_Factory::tabs_definition(), $item_id );
	}

	private function root( array $tab_ids, array $panel_ids ): array {
		$to_items = fn ( array $ids, string $part ) => array_map( fn ( string $id ) => [ 'id' => $id, 'part' => $part ], $ids );

		return [
			'id' => 'root',
			'part' => 'root',
			'elements' => [
				[ 'id' => 'tab_list', 'part' => 'tab_list', 'elements' => $to_items( $tab_ids, 'tab' ) ],
				[ 'id' => 'panel_area', 'part' => 'panel_area', 'elements' => $to_items( $panel_ids, 'panel' ) ],
			],
		];
	}
}
