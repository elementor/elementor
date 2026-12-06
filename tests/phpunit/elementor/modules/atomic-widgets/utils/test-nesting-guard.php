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
