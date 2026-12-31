<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Nesting_Guard extends TestCase {

	public function test_sanitize__keeps_valid_tree_untouched() {
		// Arrange
		$tree = [
			$this->node( 'a1', 'e-flexbox', [], [
				$this->node( 'a2', 'e-heading' ),
				$this->node( 'a3', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__removes_link_from_inner_link_and_keeps_the_element() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( $this->linked(), $result['nodes'][0]['settings'] );
		$this->assertSame( [], $result['nodes'][0]['elements'][0]['settings'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::CODE_LINK_REMOVED, $result['omitted'][0]['code'] );
		$this->assertSame( 'inner', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'outer', $result['omitted'][0]['conflicts_with'] );
		$this->assertSame( [ 0, 0 ], $result['omitted'][0]['path'] );
		$this->assertNotEmpty( $result['omitted'][0]['reason'] );
	}

	public function test_sanitize__removes_anchor_tag_from_inner_container() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-div-block', [ 'tag' => $this->string_prop( 'a' ) ] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertArrayNotHasKey( 'tag', $result['nodes'][0]['elements'][0]['settings'] );
		$this->assertCount( 1, $result['omitted'] );
	}

	public function test_sanitize__keeps_other_settings_when_removing_link() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() + [ 'text' => 'Hi' ] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [ 'text' => 'Hi' ], $result['nodes'][0]['elements'][0]['settings'] );
	}

	public function test_sanitize__removes_link_from_content_of_linked_menu_item() {
		// Arrange
		$tree = [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'item', 'e-menu-item', $this->linked(), [
					$this->node( 'button', 'e-button', $this->linked() ),
				] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'button', $result['omitted'][0]['element_id'] );
	}

	public function test_sanitize__allows_link_inside_unlinked_menu_item() {
		// Arrange
		$tree = [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'item', 'e-menu-item', [], [
					$this->node( 'button', 'e-button', $this->linked() ),
				] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__removes_menu_inside_link() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'heading', 'e-heading' ),
				$this->node( 'menu', 'e-menu', [], [ $this->node( 'child', 'e-menu-items' ) ] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['nodes'][0]['elements'] );
		$this->assertSame( 'heading', $result['nodes'][0]['elements'][0]['id'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::CODE_ELEMENT_REMOVED, $result['omitted'][0]['code'] );
		$this->assertSame( 'menu', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'outer', $result['omitted'][0]['conflicts_with'] );
		$this->assertSame( [ 0, 1 ], $result['omitted'][0]['path'] );
	}

	public function test_sanitize__removes_menu_inside_menu() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-menu', [], [
				$this->node( 'items', 'e-menu-items', [], [
					$this->node( 'entry', 'e-menu-entry', [], [
						$this->node( 'item', 'e-menu-item', [], [
							$this->node( 'inner', 'e-menu' ),
						] ),
					] ),
				] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'inner', $result['omitted'][0]['element_id'] );
		$this->assertSame( [], $result['nodes'][0]['elements'][0]['elements'][0]['elements'][0]['elements'] );
	}

	public function test_sanitize__allows_menu_inside_submenu() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-menu', [], [
				$this->node( 'entry', 'e-menu-entry', [], [
					$this->node( 'submenu', 'e-menu-submenu', [], [
						$this->node( 'inner', 'e-menu' ),
					] ),
				] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__reads_widget_type_before_el_type() {
		// Arrange
		$tree = [
			[
				'id' => 'outer',
				'elType' => 'widget',
				'widgetType' => 'e-button',
				'settings' => $this->linked(),
				'elements' => [
					[
						'id' => 'inner',
						'elType' => 'widget',
						'widgetType' => 'e-button',
						'settings' => $this->linked(),
					],
				],
			],
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'e-button', $result['omitted'][0]['element_type'] );
	}

	public function test_sanitize__ignores_empty_link_destination() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', [ 'link' => [ '$$type' => 'link', 'value' => [ 'destination' => null ] ] ], [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__uses_ancestors_as_context_for_inserted_nodes() {
		// Arrange
		$document = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-flexbox' ),
			] ),
		];
		$inserted = [
			$this->node( 'new-link', 'e-button', $this->linked() ),
			$this->node( 'new-menu', 'e-menu' ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $inserted, Nesting_Guard::find_ancestor_chain( $document, 'inner' ) );

		// Assert
		$this->assertCount( 1, $result['nodes'] );
		$this->assertSame( 'new-link', $result['nodes'][0]['id'] );
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertSame( [ 'link_removed', 'element_removed' ], array_column( $result['omitted'], 'action' ) );
		$this->assertSame( [ [ 0 ], [ 1 ] ], array_column( $result['omitted'], 'path' ) );
	}

	public function test_sanitize__allows_insertion_at_document_root() {
		// Arrange
		$inserted = [ $this->node( 'new', 'e-menu' ) ];

		// Act
		$result = Nesting_Guard::sanitize( $inserted, Nesting_Guard::find_ancestor_chain( [], 'document' ) );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__leaves_violations_listed_in_the_baseline_alone() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];
		$baseline = Nesting_Guard::collect_violation_keys( $tree );

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], $baseline );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__reports_only_violations_introduced_after_the_baseline() {
		// Arrange
		$before = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'old', 'e-button', $this->linked() ),
				$this->node( 'new', 'e-button' ),
			] ),
		];
		$after = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'old', 'e-button', $this->linked() ),
				$this->node( 'new', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $after, [], Nesting_Guard::collect_violation_keys( $before ) );

		// Assert
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'new', $result['omitted'][0]['element_id'] );
		$this->assertSame( $this->linked(), $result['nodes'][0]['elements'][0]['settings'] );
	}

	public function test_sanitize__drops_the_touched_outer_link_instead_of_stripping_existing_inner_links() {
		// Arrange
		$before = [ $this->node( 'outer', 'e-flexbox', [], [ $this->node( 'inner', 'e-button', $this->linked() ) ] ) ];
		$after = [ $this->node( 'outer', 'e-flexbox', $this->linked( 'https://new.com' ), [ $this->node( 'inner', 'e-button', $this->linked() ) ] ) ];

		// Act
		$result = Nesting_Guard::sanitize( $after, [], Nesting_Guard::collect_violation_keys( $before ), null, [ 'outer' ] );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertSame( $this->linked(), $result['nodes'][0]['elements'][0]['settings'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'outer', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'inner', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_sanitize__drops_the_touched_outer_link_instead_of_removing_a_menu_inside_it() {
		// Arrange
		$after = [ $this->node( 'outer', 'e-flexbox', $this->linked(), [ $this->node( 'menu', 'e-menu' ) ] ) ];

		// Act
		$result = Nesting_Guard::sanitize( $after, [], [], null, [ 'outer' ] );

		// Assert
		$this->assertSame( 'menu', $result['nodes'][0]['elements'][0]['id'] );
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertSame( [ 'link_removed' ], array_column( $result['omitted'], 'action' ) );
	}

	public function test_sanitize__keeps_touched_outer_link_when_nothing_inside_conflicts() {
		// Arrange
		$after = [ $this->node( 'outer', 'e-flexbox', $this->linked(), [ $this->node( 'heading', 'e-heading' ) ] ) ];

		// Act
		$result = Nesting_Guard::sanitize( $after, [], [], null, [ 'outer' ] );

		// Assert
		$this->assertSame( $this->linked(), $result['nodes'][0]['settings'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__does_not_treat_empty_url_as_a_link() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked( '  ' ), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__recognizes_anchor_tag_in_any_case() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-div-block', [ 'tag' => $this->string_prop( 'A' ) ], [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertCount( 1, $result['omitted'] );
	}

	public function test_sanitize__names_elements_without_an_id_by_position() {
		// Arrange
		$tree = [
			[
				'elType' => 'e-flexbox',
				'settings' => $this->linked(),
				'elements' => [
					[ 'elType' => 'e-heading' ],
					[
						'elType' => 'e-button',
						'settings' => $this->linked(),
					],
				],
			],
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree );

		// Assert
		$this->assertSame( 'position 0.1', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'position 0', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_sanitize__treats_an_existing_violation_moved_under_another_link_as_new() {
		// Arrange
		$before = [
			$this->node( 'a', 'e-flexbox', $this->linked(), [ $this->node( 'inner', 'e-button', $this->linked() ) ] ),
			$this->node( 'b', 'e-flexbox', $this->linked() ),
		];
		$after = [
			$this->node( 'a', 'e-flexbox', $this->linked() ),
			$this->node( 'b', 'e-flexbox', $this->linked(), [ $this->node( 'inner', 'e-button', $this->linked() ) ] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $after, [], Nesting_Guard::collect_violation_keys( $before ) );

		// Assert
		$this->assertSame( 'b', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_contains_element__finds_nested_ids() {
		// Arrange
		$tree = [ $this->node( 'a', 'e-flexbox', [], [ $this->node( 'b', 'e-heading' ) ] ) ];

		// Act & Assert
		$this->assertTrue( Nesting_Guard::contains_element( $tree, 'b' ) );
		$this->assertFalse( Nesting_Guard::contains_element( $tree, 'c' ) );
	}

	public function test_sanitize__strips_outer_link_and_keeps_component_containing_menu() {
		// Arrange
		$resolver = $this->component_resolver( [
			426 => [
				$this->node( 'comp-div', 'e-div-block', [], [
					$this->node( 'comp-menu', 'e-menu' ),
				] ),
			],
		] );
		$tree = [
			$this->node( 'outer', 'e-div-block', $this->linked( 'https://example.com/outer' ), [
				$this->component_node( 'inst-1', 426 ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], [], null, [], $resolver );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertCount( 1, $result['nodes'][0]['elements'] );
		$this->assertSame( 'inst-1', $result['nodes'][0]['elements'][0]['id'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::CODE_LINK_REMOVED, $result['omitted'][0]['code'] );
		$this->assertSame( Nesting_Guard::ACTION_LINK_REMOVED, $result['omitted'][0]['action'] );
		$this->assertSame( Nesting_Guard::KIND_MENU_IN_LINK, $result['omitted'][0]['kind'] );
		$this->assertSame( 'outer', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'inst-1', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_sanitize__strips_outer_link_and_keeps_component_containing_link() {
		// Arrange
		$resolver = $this->component_resolver( [
			427 => [
				$this->node( 'comp-heading', 'e-heading', $this->linked( 'https://example.com/inner' ) ),
			],
		] );
		$tree = [
			$this->node( 'outer', 'e-div-block', $this->linked(), [
				$this->node( 'wrapper', 'e-flexbox', [], [
					$this->component_node( 'inst-2', 427 ),
				] ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], [], null, [], $resolver );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertSame( 'inst-2', $result['nodes'][0]['elements'][0]['elements'][0]['id'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::ACTION_LINK_REMOVED, $result['omitted'][0]['action'] );
		$this->assertSame( Nesting_Guard::KIND_LINK_IN_LINK, $result['omitted'][0]['kind'] );
		$this->assertSame( 'outer', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'inst-2', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_sanitize__resolves_nested_components_and_handles_cycles() {
		// Arrange
		$resolver = $this->component_resolver( [
			10 => [ $this->component_node( 'nested-11', 11 ) ],
			11 => [
				$this->component_node( 'cycle-10', 10 ),
				$this->node( 'deep-menu', 'e-menu' ),
			],
		] );
		$tree = [
			$this->node( 'outer', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-10', 10 ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], [], null, [], $resolver );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['settings'] );
		$this->assertSame( 'inst-10', $result['nodes'][0]['elements'][0]['id'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::KIND_MENU_IN_LINK, $result['omitted'][0]['kind'] );
	}

	public function test_sanitize__respects_overridable_link_overrides_on_component_instance() {
		// Arrange
		$resolver = $this->component_resolver( [
			20 => [
				$this->node( 'btn', 'e-button', [
					'link' => [
						'$$type' => 'overridable',
						'value' => [
							'override_key' => 'btn-link',
							'origin_value' => null,
						],
					],
				] ),
			],
			21 => [
				$this->node( 'btn', 'e-button', [
					'link' => [
						'$$type' => 'overridable',
						'value' => [
							'override_key' => 'btn-link',
							'origin_value' => $this->linked( 'https://example.com/origin' )['link'],
						],
					],
				] ),
			],
		] );

		$tree_with_added_link = [
			$this->node( 'outer-add', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-add', 20, [
					$this->override_prop( 'btn-link', $this->linked( 'https://example.com/override' )['link'] ),
				] ),
			] ),
		];

		$tree_with_cleared_link = [
			$this->node( 'outer-clear', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-clear', 21, [
					$this->override_prop( 'btn-link', null ),
				] ),
			] ),
		];

		// Act
		$added_result = Nesting_Guard::sanitize( $tree_with_added_link, [], [], null, [], $resolver );
		$cleared_result = Nesting_Guard::sanitize( $tree_with_cleared_link, [], [], null, [], $resolver );

		// Assert
		$this->assertSame( [], $added_result['nodes'][0]['settings'] );
		$this->assertCount( 1, $added_result['omitted'] );
		$this->assertSame( 'outer-add', $added_result['omitted'][0]['element_id'] );

		$this->assertSame( $this->linked(), $cleared_result['nodes'][0]['settings'] );
		$this->assertSame( [], $cleared_result['omitted'] );
	}

	public function test_sanitize__keeps_plain_component_inside_linked_container() {
		// Arrange
		$resolver = $this->component_resolver( [
			30 => [ $this->node( 'txt', 'e-heading' ) ],
		] );
		$tree = [
			$this->node( 'outer', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-30', 30 ),
			] ),
		];

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], [], null, [], $resolver );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__handles_menu_in_menu_via_component_and_allows_inside_submenu() {
		// Arrange
		$resolver = $this->component_resolver( [
			40 => [ $this->node( 'inner-menu', 'e-menu' ) ],
		] );
		$in_menu_item = [
			$this->node( 'outer-menu', 'e-menu', [], [
				$this->node( 'item', 'e-menu-item', [], [
					$this->component_node( 'inst-40', 40 ),
				] ),
			] ),
		];
		$in_submenu = [
			$this->node( 'outer-menu', 'e-menu', [], [
				$this->node( 'submenu', 'e-menu-submenu', [], [
					$this->component_node( 'inst-40', 40 ),
				] ),
			] ),
		];

		// Act
		$blocked = Nesting_Guard::sanitize( $in_menu_item, [], [], null, [], $resolver );
		$allowed = Nesting_Guard::sanitize( $in_submenu, [], [], null, [], $resolver );

		// Assert
		$this->assertCount( 1, $blocked['omitted'] );
		$this->assertSame( Nesting_Guard::ACTION_ELEMENT_REMOVED, $blocked['omitted'][0]['action'] );
		$this->assertSame( Nesting_Guard::KIND_MENU_IN_MENU, $blocked['omitted'][0]['kind'] );
		$this->assertSame( [], $blocked['nodes'][0]['elements'][0]['elements'] );
		$this->assertSame( [], $allowed['omitted'] );
	}

	public function test_sanitize__preserves_baseline_component_violations_including_multiple_components() {
		// Arrange
		$resolver = $this->component_resolver( [
			50 => [ $this->node( 'm1', 'e-menu' ) ],
			51 => [ $this->node( 'h1', 'e-heading', $this->linked() ) ],
		] );
		$tree = [
			$this->node( 'outer', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-50', 50 ),
				$this->component_node( 'inst-51', 51 ),
			] ),
		];
		$baseline = Nesting_Guard::collect_violation_keys( $tree, $resolver );

		// Act
		$result = Nesting_Guard::sanitize( $tree, [], $baseline, null, [], $resolver );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_sanitize__omits_conflicting_component_under_readonly_linked_ancestor() {
		// Arrange
		$resolver = $this->component_resolver( [
			60 => [ $this->node( 'm1', 'e-menu' ) ],
		] );
		$document = [
			$this->node( 'outer', 'e-div-block', $this->linked(), [
				$this->node( 'inner', 'e-flexbox' ),
			] ),
		];
		$inserted = [ $this->component_node( 'inst-60', 60 ) ];

		// Act
		$result = Nesting_Guard::sanitize(
			$inserted,
			Nesting_Guard::find_ancestor_chain( $document, 'inner' ),
			[],
			null,
			[],
			$resolver
		);

		// Assert
		$this->assertSame( [], $result['nodes'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( Nesting_Guard::ACTION_ELEMENT_REMOVED, $result['omitted'][0]['action'] );
		$this->assertSame( Nesting_Guard::KIND_MENU_IN_LINK, $result['omitted'][0]['kind'] );
		$this->assertSame( 'inst-60', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'outer', $result['omitted'][0]['conflicts_with'] );
	}

	public function test_inspect_elements__memoizes_diamond_component_dag_in_linear_time() {
		// Arrange: 30-level diamond DAG (2^30 paths without memoization).
		$map = [];
		for ( $i = 0; $i < 30; $i++ ) {
			$map[ $i ] = [
				$this->component_node( "a-$i", $i + 1 ),
				$this->component_node( "b-$i", $i + 1 ),
			];
		}
		$map[30] = [ $this->node( 'leaf', 'e-heading' ) ];
		$resolver = $this->component_resolver( $map );

		// Act
		$flags = Nesting_Guard::inspect_elements( [ $this->component_node( 'root', 0 ) ], $resolver );

		// Assert
		$this->assertSame(
			[
				'has_menu' => false,
				'has_menu_outside_submenus' => false,
				'has_link' => false,
			],
			$flags
		);
	}

	public function test_inspect_elements__returns_cycle_safe_menu_and_link_flags() {
		// Arrange
		$resolver = $this->component_resolver( [
			70 => [
				$this->node( 'submenu', 'e-menu-submenu', [], [
					$this->node( 'sub-menu', 'e-menu' ),
				] ),
			],
			71 => [
				$this->component_node( 'c72', 72 ),
			],
			72 => [
				$this->component_node( 'c71', 71 ),
				$this->node( 'h', 'e-heading', $this->linked() ),
			],
		] );

		// Act
		$submenu_only = Nesting_Guard::inspect_elements( [ $this->component_node( 'i70', 70 ) ], $resolver );
		$nested_link = Nesting_Guard::inspect_elements( [ $this->component_node( 'i71', 71 ) ], $resolver );

		// Assert
		$this->assertSame(
			[
				'has_menu' => true,
				'has_menu_outside_submenus' => false,
				'has_link' => false,
			],
			$submenu_only
		);
		$this->assertSame(
			[
				'has_menu' => false,
				'has_menu_outside_submenus' => false,
				'has_link' => true,
			],
			$nested_link
		);
	}

	public function test_inspect_elements__does_not_poison_memo_on_cycle_truncation() {
		// Arrange
		$resolver = $this->component_resolver( [
			80 => [
				$this->component_node( 'b-in-a', 81 ),
				$this->node( 'menu-in-a', 'e-menu' ),
			],
			81 => [
				$this->component_node( 'a-in-b', 80 ),
			],
		] );
		$memo = [];

		// Act
		$flags_a = Nesting_Guard::inspect_elements( [ $this->component_node( 'root-a', 80 ) ], $resolver, [], [], $memo );
		$flags_b = Nesting_Guard::inspect_elements( [ $this->component_node( 'root-b', 81 ) ], $resolver, [], [], $memo );

		// Assert
		$this->assertTrue( $flags_a['has_menu'] );
		$this->assertTrue( $flags_b['has_menu'] );
		$this->assertArrayNotHasKey( '81|0', $memo );
	}

	public function test_sanitize__caches_component_resolution_per_sanitize_pass() {
		// Arrange
		$calls = [];
		$base_resolver = $this->component_resolver( [
			90 => [ $this->component_node( 'nested-91', 91 ) ],
			91 => [ $this->node( 'leaf-link', 'e-heading', $this->linked() ) ],
		] );
		$counting_resolver = static function ( array $node ) use ( $base_resolver, &$calls ) {
			$component_id = $node['settings']['component_instance']['value']['component_id']['value'] ?? null;

			if ( null !== $component_id ) {
				$calls[ $component_id ] = ( $calls[ $component_id ] ?? 0 ) + 1;
			}

			return $base_resolver( $node );
		};
		$tree = [
			$this->node( 'outer-1', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-90-a', 90 ),
				$this->component_node( 'inst-90-b', 90 ),
			] ),
			$this->node( 'outer-2', 'e-div-block', $this->linked(), [
				$this->component_node( 'inst-90-c', 90 ),
			] ),
		];

		// Act
		Nesting_Guard::sanitize( $tree, [], [], null, [], $counting_resolver );
		$calls_after_first = $calls;

		Nesting_Guard::sanitize( $tree, [], [], null, [], $counting_resolver );

		// Assert
		$this->assertSame( 1, $calls_after_first[90] );
		$this->assertSame( 1, $calls_after_first[91] );
		$this->assertSame( 2, $calls[90] );
		$this->assertSame( 2, $calls[91] );
	}

	private function component_node( string $id, int $component_id, array $overrides = [] ): array {
		$instance_value = [
			'component_id' => [
				'$$type' => 'number',
				'value' => $component_id,
			],
		];

		if ( ! empty( $overrides ) ) {
			$instance_value['overrides'] = [
				'$$type' => 'overrides',
				'value' => $overrides,
			];
		}

		return [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => 'e-component',
			'settings' => [
				'component_instance' => [
					'$$type' => 'component-instance',
					'value' => $instance_value,
				],
			],
			'elements' => [],
		];
	}

	private function override_prop( string $key, $value ): array {
		return [
			'$$type' => 'override',
			'value' => [
				'override_key' => $key,
				'override_value' => $value,
			],
		];
	}

	private function component_resolver( array $map ): callable {
		return static function ( array $node ) use ( $map ) {
			if ( 'e-component' !== Nesting_Guard::get_type( $node ) ) {
				return null;
			}

			$component_id = $node['settings']['component_instance']['value']['component_id']['value'] ?? null;

			if ( null === $component_id || ! isset( $map[ $component_id ] ) ) {
				return null;
			}

			return [
				'id' => $component_id,
				'elements' => $map[ $component_id ],
			];
		};
	}

	private function node( string $id, string $type, array $settings = [], array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => $type,
			'settings' => $settings,
			'elements' => $children,
		];
	}

	private function linked( string $url = 'https://example.com' ): array {
		return [
			'link' => [
				'$$type' => 'link',
				'value' => [
					'destination' => [
						'$$type' => 'url',
						'value' => $url,
					],
				],
			],
		];
	}

	private function string_prop( string $value ): array {
		return [
			'$$type' => 'string',
			'value' => $value,
		];
	}
}
