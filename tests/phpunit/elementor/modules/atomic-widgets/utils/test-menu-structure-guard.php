<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\Utils\Menu_Structure_Guard;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Menu_Structure_Guard extends TestCase {

	public function test_sanitize__keeps_a_valid_menu_untouched() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ), $this->entry( 'e2' ) ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__ignores_trees_without_a_menu() {
		// Arrange
		$tree = [ $this->node( 'a1', 'e-flexbox', [], [ $this->node( 'a2', 'e-heading' ) ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__removes_an_entry_without_an_item_and_keeps_the_others() {
		// Arrange
		$broken = $this->node( 'broken', 'e-menu-entry' );
		$tree = [ $this->menu( [ $this->entry( 'e1' ), $broken ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$entries = $result['nodes'][0]['elements'][0]['elements'];
		$this->assertCount( 1, $entries );
		$this->assertSame( 'e1', $entries[0]['id'] );
		$this->assertSame( 'element_removed', $result['omitted'][0]['action'] );
		$this->assertSame( 'broken', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'e-menu-entry', $result['omitted'][0]['element_type'] );
		$this->assertSame( [ 0, 0, 1 ], $result['omitted'][0]['path'] );
	}

	public function test_sanitize__removes_the_menu_when_no_entry_is_left() {
		// Arrange
		$tree = [
			$this->node( 'keep', 'e-heading' ),
			$this->menu( [ $this->node( 'broken', 'e-menu-entry' ) ], 'menu1' ),
		];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['nodes'] );
		$this->assertSame( 'keep', $result['nodes'][0]['id'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'menu1', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'e-menu', $result['omitted'][0]['element_type'] );
		$this->assertSame( [ 1 ], $result['omitted'][0]['path'] );
	}

	public function test_sanitize__removes_the_menu_when_it_has_no_items_shell() {
		// Arrange
		$tree = [ $this->node( 'menu1', 'e-menu', [], [ $this->toggle() ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertSame( 'element_removed', $result['omitted'][0]['action'] );
		$this->assertStringContainsString( 'e-menu-items', $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__removes_the_menu_when_it_has_no_toggle() {
		// Arrange
		$tree = [ $this->node( 'menu1', 'e-menu', [], [ $this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ) ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertStringContainsString( 'e-menu-toggle', $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__keeps_the_first_items_shell_and_drops_the_second() {
		// Arrange
		$tree = [ $this->node( 'menu1', 'e-menu', [], [
			$this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ),
			$this->node( 'items2', 'e-menu-items', [], [ $this->entry( 'e2' ) ] ),
			$this->toggle(),
		] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$menu_children = array_column( $result['nodes'][0]['elements'], 'id' );
		$this->assertSame( [ 'items', 'toggle' ], $menu_children );
		$this->assertSame( [ 'e1' ], array_column( $result['nodes'][0]['elements'][0]['elements'], 'id' ) );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'items2', $result['omitted'][0]['element_id'] );
		$this->assertStringContainsString( 'already has an <e-menu-items>', $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__keeps_the_first_toggle_and_drops_the_second() {
		// Arrange
		$tree = [ $this->node( 'menu1', 'e-menu', [], [
			$this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ),
			$this->toggle( 'toggle' ),
			$this->toggle( 'toggle2' ),
		] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$menu_children = array_column( $result['nodes'][0]['elements'], 'id' );
		$this->assertSame( [ 'items', 'toggle' ], $menu_children );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'toggle2', $result['omitted'][0]['element_id'] );
		$this->assertStringContainsString( 'already has an <e-menu-toggle>', $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__removes_the_menu_when_the_toggle_lacks_its_open_state() {
		// Arrange
		$toggle = $this->node( 'toggle', 'e-menu-toggle', [], [ $this->node( 'closed', 'e-menu-toggle-closed' ) ] );
		$tree = [ $this->node( 'menu1', 'e-menu', [], [ $this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ), $toggle ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertStringContainsString( 'e-menu-toggle-open', $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__removes_submenu_layers_when_the_entry_flag_is_off() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', [], [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$this->node( 'sub1', 'e-menu-submenu' ),
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $this->menu( [ $entry ] ) ] );

		// Assert
		$children = $result['nodes'][0]['elements'][0]['elements'][0]['elements'];
		$this->assertCount( 1, $children );
		$this->assertSame( 'item1', $children[0]['id'] );
		$this->assertSame( [ 'trigger1', 'sub1' ], array_column( $result['omitted'], 'element_id' ) );
	}

	public function test_sanitize__keeps_submenu_layers_when_the_entry_flag_is_on() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$this->node( 'sub1', 'e-menu-submenu' ),
		] );
		$tree = [ $this->menu( [ $entry ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__reads_a_raw_boolean_submenu_flag() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', [ 'submenu' => true ], [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'sub1', 'e-menu-submenu' ),
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $this->menu( [ $entry ] ) ] );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__fixes_a_menu_nested_inside_a_submenu() {
		// Arrange
		$inner = $this->node( 'inner', 'e-menu', [], [ $this->toggle( 'toggle2' ) ] );
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$this->node( 'sub1', 'e-menu-submenu', [], [ $inner ] ),
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $this->menu( [ $entry ] ) ] );

		// Assert
		$submenu = $result['nodes'][0]['elements'][0]['elements'][0]['elements'][2];
		$this->assertSame( [], $submenu['elements'] );
		$this->assertSame( [ 'inner' ], array_column( $result['omitted'], 'element_id' ) );
		$this->assertSame( [ 0, 0, 0, 2, 0 ], $result['omitted'][0]['path'] );
	}

	public function test_sanitize__reports_only_the_outermost_removal() {
		// Arrange
		$inner_menu = $this->node( 'inner', 'e-menu', [], [ $this->toggle( 'toggle2' ) ] );
		$layer = $this->node( 'sub1', 'e-menu-submenu', [], [ $inner_menu ] );
		$entry = $this->node( 'e1', 'e-menu-entry', [], [ $this->node( 'item1', 'e-menu-item' ), $layer ] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $this->menu( [ $entry ] ) ] );

		// Assert
		$this->assertSame( [ 'sub1' ], array_column( $result['omitted'], 'element_id' ) );
	}

	public function test_sanitize__skips_malformed_nodes_without_failing() {
		// Arrange
		$tree = [ $this->node( 'a1', 'e-flexbox', [], [ null, 'text' ] ), 'junk' ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
		$this->assertNull( Menu_Structure_Guard::protection_for( $tree, 'a1', 'delete' ) );
	}

	public function test_sanitize__names_elements_with_the_labeler() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ), $this->node( 'broken', 'e-menu-entry' ) ] ) ];

		// Act
		$result = Menu_Structure_Guard::sanitize( $tree, fn( array $node ) => 'label-' . $node['id'] );

		// Assert
		$this->assertSame( 'label-broken', $result['omitted'][0]['element_id'] );
	}

	public function test_canonical_rank__orders_the_locked_children() {
		// Assert
		$this->assertLessThan(
			Menu_Structure_Guard::canonical_rank( 'e-menu', 'e-menu-toggle' ),
			Menu_Structure_Guard::canonical_rank( 'e-menu', 'e-menu-items' )
		);
		$this->assertLessThan(
			Menu_Structure_Guard::canonical_rank( 'e-menu-entry', 'e-menu-submenu-trigger' ),
			Menu_Structure_Guard::canonical_rank( 'e-menu-entry', 'e-menu-item' )
		);
		$this->assertLessThan(
			Menu_Structure_Guard::canonical_rank( 'e-menu-entry', 'e-menu-submenu' ),
			Menu_Structure_Guard::canonical_rank( 'e-menu-entry', 'e-menu-submenu-trigger' )
		);
		$this->assertLessThan(
			Menu_Structure_Guard::canonical_rank( 'e-menu-toggle', 'e-menu-toggle-open' ),
			Menu_Structure_Guard::canonical_rank( 'e-menu-toggle', 'e-menu-toggle-closed' )
		);
		$this->assertNull( Menu_Structure_Guard::canonical_rank( 'e-flexbox', 'e-heading' ) );
	}

	public function test_protection__blocks_every_change_to_a_locked_shell() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ), $this->entry( 'e2' ) ] ) ];

		foreach ( [ 'items', 'toggle', 'closed', 'open', 'item-e1' ] as $shell_id ) {
			foreach ( [ 'delete', 'move', 'duplicate' ] as $operation ) {
				// Act
				$blocked = Menu_Structure_Guard::protection_for( $tree, $shell_id, $operation );

				// Assert
				$this->assertNotNull( $blocked, "$operation of $shell_id" );
				$this->assertNotSame( '', $blocked['reason'] );
			}
		}
	}

	public function test_protection__blocks_deleting_the_last_entry_only() {
		// Arrange
		$two = [ $this->menu( [ $this->entry( 'e1' ), $this->entry( 'e2' ) ] ) ];
		$one = [ $this->menu( [ $this->entry( 'e1' ) ] ) ];

		// Act & Assert
		$this->assertNull( Menu_Structure_Guard::protection_for( $two, 'e1', 'delete' ) );
		$this->assertNotNull( Menu_Structure_Guard::protection_for( $one, 'e1', 'delete' ) );
		$this->assertNull( Menu_Structure_Guard::protection_for( $one, 'e1', 'duplicate' ) );
		$this->assertNull( Menu_Structure_Guard::protection_for( $one, 'e1', 'move', 'items' ) );
	}

	public function test_protection__blocks_moving_the_last_entry_to_another_parent_only() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ) ] ) ];

		// Act & Assert
		$this->assertNotNull( Menu_Structure_Guard::protection_for( $tree, 'e1', 'move', 'other-items' ) );
		$this->assertNull( Menu_Structure_Guard::protection_for( $tree, 'e1', 'move', 'items' ) );
	}

	public function test_protection__allows_changes_to_content_inside_a_menu_item() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', [], [
			$this->node( 'item1', 'e-menu-item', [], [ $this->node( 'text1', 'e-paragraph' ) ] ),
		] );
		$tree = [ $this->menu( [ $entry ] ) ];

		// Act & Assert
		$this->assertNull( Menu_Structure_Guard::protection_for( $tree, 'text1', 'delete' ) );
		$this->assertNull( Menu_Structure_Guard::protection_for( $tree, 'text1', 'move' ) );
	}

	public function test_protection__blocks_deleting_the_submenu_while_the_flag_is_on() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$this->node( 'sub1', 'e-menu-submenu' ),
		] );
		$tree = [ $this->menu( [ $entry ] ) ];

		// Act & Assert
		$this->assertNotNull( Menu_Structure_Guard::protection_for( $tree, 'sub1', 'delete' ) );
		$this->assertNotNull( Menu_Structure_Guard::protection_for( $tree, 'trigger1', 'delete' ) );
	}

	public function test_protection__ignores_elements_outside_a_menu() {
		// Arrange
		$tree = [ $this->node( 'a1', 'e-flexbox', [], [ $this->node( 'a2', 'e-heading' ) ] ) ];

		// Act & Assert
		$this->assertNull( Menu_Structure_Guard::protection_for( $tree, 'a2', 'delete' ) );
	}

	public function test_sanitize_into__drops_submenu_layers_appended_to_an_entry_with_submenu_off() {
		// Arrange
		$entry = $this->entry( 'e1' );
		$menu = $this->menu( [ $entry ] );
		$ancestors = [ $menu, $this->node( 'items', 'e-menu-items' ), $entry ];
		$layer = $this->node( 'trigger', 'e-menu-submenu-trigger' );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $layer ], $ancestors );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertSame( Menu_Structure_Guard::KIND_UNUSED_SUBMENU_LAYER, $result['omitted'][0]['kind'] );
	}

	public function test_sanitize_into__keeps_submenu_layers_appended_to_an_entry_with_submenu_on() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [ $this->node( 'item-e1', 'e-menu-item' ) ] );
		$menu = $this->menu( [ $entry ] );
		$ancestors = [ $menu, $this->node( 'items', 'e-menu-items' ), $entry ];
		$layer = $this->node( 'trigger', 'e-menu-submenu-trigger' );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $layer ], $ancestors );

		// Assert
		$this->assertCount( 1, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize_into__drops_a_toggle_replacement_missing_its_open_state() {
		// Arrange
		$menu = $this->node( 'menu1', 'e-menu', [], [] );
		$ancestors = [ $menu ];
		$toggle = $this->node( 'toggle', 'e-menu-toggle', [], [ $this->node( 'closed', 'e-menu-toggle-closed' ) ] );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $toggle ], $ancestors );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertSame( Menu_Structure_Guard::KIND_INCOMPLETE_MENU, $result['omitted'][0]['kind'] );
	}

	public function test_sanitize_into__keeps_valid_replacement_items_when_the_menu_is_emptied() {
		// Arrange
		$empty_menu = $this->node( 'menu1', 'e-menu', [], [] );
		$item = $this->entry( 'new' );
		$items_node = $this->node( 'items', 'e-menu-items', [], [ $item ] );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $items_node ], [ $empty_menu ] );

		// Assert
		$this->assertCount( 1, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize_into__drops_a_second_item_appended_to_an_entry_that_already_has_one() {
		// Arrange
		$entry = $this->entry( 'e1' );
		$ancestors = [ $this->menu( [ $entry ] ), $this->node( 'items', 'e-menu-items' ), $entry ];
		$second_item = $this->node( 'item-2', 'e-menu-item' );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $second_item ], $ancestors );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertSame( 'e-menu-item', $result['omitted'][0]['element_type'] );
		$this->assertSame( Menu_Structure_Guard::KIND_INCOMPLETE_MENU, $result['omitted'][0]['kind'] );
	}

	public function test_sanitize_into__drops_a_second_submenu_trigger_appended_to_an_entry_with_submenu_on() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item-e1', 'e-menu-item' ),
			$this->node( 'trigger-1', 'e-menu-submenu-trigger' ),
		] );
		$ancestors = [ $this->menu( [ $entry ] ), $this->node( 'items', 'e-menu-items' ), $entry ];
		$second_trigger = $this->node( 'trigger-2', 'e-menu-submenu-trigger' );

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [ $second_trigger ], $ancestors );

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertSame( 'e-menu-submenu-trigger', $result['omitted'][0]['element_type'] );
		$this->assertSame( Menu_Structure_Guard::KIND_INCOMPLETE_MENU, $result['omitted'][0]['kind'] );
	}

	public function test_replacement_problem__flags_a_menu_replaced_with_items_only() {
		// Arrange
		$menu = $this->node( 'menu1', 'e-menu', [], [
			$this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ),
		] );

		// Act
		$problem = Menu_Structure_Guard::replacement_problem( $menu, [ $this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ) ] );

		// Assert
		$this->assertNotNull( $problem );
	}

	public function test_replacement_problem__flags_an_entry_replaced_with_only_a_submenu_trigger() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [] );

		// Act
		$problem = Menu_Structure_Guard::replacement_problem( $entry, [ $this->node( 'trigger', 'e-menu-submenu-trigger' ) ] );

		// Assert
		$this->assertNotNull( $problem );
	}

	public function test_replacement_problem__accepts_a_complete_menu_replacement() {
		// Arrange
		$menu = $this->node( 'menu1', 'e-menu', [], [] );

		// Act
		$problem = Menu_Structure_Guard::replacement_problem( $menu, [
			$this->node( 'items', 'e-menu-items', [], [ $this->entry( 'e1' ) ] ),
			$this->toggle(),
		] );

		// Assert
		$this->assertNull( $problem );
	}

	public function test_replacement_problem__flags_items_replaced_with_no_entry() {
		// Arrange
		$items = $this->node( 'items', 'e-menu-items', [], [] );

		// Act
		$problem = Menu_Structure_Guard::replacement_problem( $items, [] );

		// Assert
		$this->assertNotNull( $problem );
	}

	public function test_replacement_problem__flags_a_toggle_replaced_with_only_its_closed_state() {
		// Arrange
		$toggle = $this->toggle();

		// Act
		$problem = Menu_Structure_Guard::replacement_problem( $toggle, [ $this->node( 'closed', 'e-menu-toggle-closed' ) ] );

		// Assert
		$this->assertNotNull( $problem );
	}

	public function test_replacement_problem__accepts_items_with_an_entry_and_a_complete_toggle() {
		// Arrange
		$items = $this->node( 'items', 'e-menu-items', [], [] );
		$toggle = $this->toggle();

		// Act
		$items_problem = Menu_Structure_Guard::replacement_problem( $items, [ $this->entry( 'e1' ) ] );
		$toggle_problem = Menu_Structure_Guard::replacement_problem( $toggle, [
			$this->node( 'closed', 'e-menu-toggle-closed' ),
			$this->node( 'open', 'e-menu-toggle-open' ),
		] );

		// Assert
		$this->assertNull( $items_problem );
		$this->assertNull( $toggle_problem );
	}

	public function test_protection__blocks_moving_a_heading_into_the_menu_items() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ) ] ), $this->node( 'h', 'e-heading' ) ];

		// Act
		$protection = Menu_Structure_Guard::protection_for( $tree, 'h', 'move', 'items' );

		// Assert
		$this->assertNotNull( $protection );
		$this->assertSame( 'move_skipped', $protection['action'] ?? 'move_skipped' );
	}

	public function test_protection__blocks_moving_a_heading_into_the_menu_root() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ) ] ), $this->node( 'h', 'e-heading' ) ];

		// Act
		$protection = Menu_Structure_Guard::protection_for( $tree, 'h', 'move', 'menu1' );

		// Assert
		$this->assertNotNull( $protection );
	}

	public function test_protection__allows_moving_an_entry_into_the_menu_items() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ), $this->entry( 'e2' ) ] ) ];

		// Act
		$protection = Menu_Structure_Guard::protection_for( $tree, 'e1', 'move', 'items' );

		// Assert
		$this->assertNull( $protection );
	}

	public function test_protection__allows_moving_content_inside_an_item() {
		// Arrange
		$item = $this->node( 'item-e1', 'e-menu-item', [], [ $this->node( 'p', 'e-paragraph' ) ] );
		$tree = [ $this->menu( [ $this->node( 'e1', 'e-menu-entry', [], [ $item ] ) ] ) ];

		// Act
		$protection = Menu_Structure_Guard::protection_for( $tree, 'p', 'move', 'item-e1' );

		// Assert
		$this->assertNull( $protection );
	}

	public function test_protection__allows_moving_an_svg_between_toggle_states() {
		// Arrange
		$tree = [ $this->menu( [ $this->entry( 'e1' ) ] ) ];
		$tree[0]['elements'][1]['elements'][0]['elements'][] = $this->node( 'svg', 'e-svg' );

		// Act
		$protection = Menu_Structure_Guard::protection_for( $tree, 'svg', 'move', 'open' );

		// Assert
		$this->assertNull( $protection );
	}

	public function test_sanitize__drops_a_second_item_in_a_composed_entry() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', [], [
			$this->node( 'item-a', 'e-menu-item' ),
			$this->node( 'item-b', 'e-menu-item' ),
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $entry ] );

		// Assert
		$this->assertCount( 1, $result['nodes'][0]['elements'] );
		$this->assertSame( 'item-a', $result['nodes'][0]['elements'][0]['id'] );
		$this->assertSame( 'item-b', $result['omitted'][0]['element_id'] );
	}

	public function test_sanitize__drops_a_second_submenu_trigger_in_a_composed_entry_with_submenu_on() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item-a', 'e-menu-item' ),
			$this->node( 'trigger-a', 'e-menu-submenu-trigger' ),
			$this->node( 'trigger-b', 'e-menu-submenu-trigger' ),
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $entry ] );

		// Assert
		$kept_ids = array_column( $result['nodes'][0]['elements'], 'id' );
		$this->assertSame( [ 'item-a', 'trigger-a' ], $kept_ids );
	}

	public function test_sanitize_into__drops_a_second_item_added_into_an_entry_with_one_item_in_the_same_batch() {
		// Arrange
		$entry = $this->entry( 'e1' );
		$ancestors = [ $this->menu( [ $entry ] ), $this->node( 'items', 'e-menu-items' ), $entry ];

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [
			$this->node( 'item-b', 'e-menu-item' ),
			$this->node( 'item-c', 'e-menu-item' ),
		], $ancestors );

		// Assert
		$this->assertCount( 0, $result['nodes'] );
		$this->assertCount( 2, $result['omitted'] );
	}

	public function test_sanitize__drops_an_entry_nested_in_a_submenu_and_keeps_its_links() {
		// Arrange
		$submenu = $this->node( 'sub1', 'e-menu-submenu', [], [
			$this->node( 'link-a', 'e-paragraph' ),
			$this->entry( 'nested' ),
		] );
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$submenu,
		] );

		// Act
		$result = Menu_Structure_Guard::sanitize( [ $this->menu( [ $entry ] ) ] );

		// Assert
		$submenu_children = $result['nodes'][0]['elements'][0]['elements'][0]['elements'][2]['elements'];
		$this->assertSame( [ 'link-a' ], array_column( $submenu_children, 'id' ) );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Menu_Structure_Guard::CODE_ELEMENT_REMOVED, $result['omitted'][0]['code'] );
		$this->assertSame( Menu_Structure_Guard::ACTION_ELEMENT_REMOVED, $result['omitted'][0]['action'] );
		$this->assertSame( Menu_Structure_Guard::KIND_ENTRY_IN_SUBMENU, $result['omitted'][0]['kind'] );
		$this->assertSame( 'nested', $result['omitted'][0]['element_id'] );
	}

	public function test_protection__blocks_moving_an_entry_into_a_submenu_and_allows_its_links() {
		// Arrange
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item-e1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$this->node( 'sub1', 'e-menu-submenu', [], [ $this->node( 'link-a', 'e-paragraph' ) ] ),
		] );
		$tree = [ $this->menu( [ $entry, $this->entry( 'e2' ) ] ) ];

		// Act
		$entry_protection = Menu_Structure_Guard::protection_for( $tree, 'e2', 'move', 'sub1' );
		$item_protection = Menu_Structure_Guard::protection_for( $tree, 'item-e1', 'move', 'sub1' );
		$link_protection = Menu_Structure_Guard::protection_for( $tree, 'link-a', 'move', 'sub1' );

		// Assert
		$this->assertNotNull( $entry_protection );
		$this->assertNotNull( $item_protection );
		$this->assertNull( $link_protection );
	}

	public function test_sanitize_into__drops_an_entry_composed_into_a_submenu_and_keeps_links() {
		// Arrange
		$submenu = $this->node( 'sub1', 'e-menu-submenu', [], [ $this->node( 'link-a', 'e-paragraph' ) ] );
		$entry = $this->node( 'e1', 'e-menu-entry', $this->submenu_flag(), [
			$this->node( 'item-e1', 'e-menu-item' ),
			$this->node( 'trigger1', 'e-menu-submenu-trigger' ),
			$submenu,
		] );
		$ancestors = [ $this->menu( [ $entry ] ), $this->node( 'items', 'e-menu-items' ), $entry, $submenu ];

		// Act
		$result = Menu_Structure_Guard::sanitize_into( [
			$this->entry( 'nested' ),
			$this->node( 'link-b', 'e-paragraph' ),
		], $ancestors );

		// Assert
		$this->assertSame( [ 'link-b' ], array_column( $result['nodes'], 'id' ) );
		$this->assertSame( Menu_Structure_Guard::CODE_ELEMENT_REMOVED, $result['omitted'][0]['code'] );
		$this->assertSame( Menu_Structure_Guard::KIND_ENTRY_IN_SUBMENU, $result['omitted'][0]['kind'] );
	}

	private function menu( array $entries, string $id = 'menu1' ): array {
		return $this->node( $id, 'e-menu', [], [
			$this->node( 'items', 'e-menu-items', [], $entries ),
			$this->toggle(),
		] );
	}

	private function toggle( string $id = 'toggle' ): array {
		return $this->node( $id, 'e-menu-toggle', [], [
			$this->node( 'closed', 'e-menu-toggle-closed' ),
			$this->node( 'open', 'e-menu-toggle-open' ),
		] );
	}

	private function entry( string $id ): array {
		return $this->node( $id, 'e-menu-entry', [], [ $this->node( 'item-' . $id, 'e-menu-item' ) ] );
	}

	private function submenu_flag(): array {
		return [ 'submenu' => [ '$$type' => 'boolean', 'value' => true ] ];
	}

	private function node( string $id, string $type, array $settings = [], array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => $type,
			'settings' => $settings,
			'elements' => $children,
		];
	}
}
