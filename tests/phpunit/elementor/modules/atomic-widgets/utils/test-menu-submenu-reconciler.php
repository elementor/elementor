<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\Utils\Menu_Submenu_Reconciler;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Menu_Submenu_Reconciler extends TestCase {

	public function test_reconcile__adds_the_trigger_and_submenu_in_order_to_a_new_entry_whose_submenu_is_on() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $tree );

		// Assert
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $result['nodes'][0]['elements'], 'elType' ) );
		$this->assertSame( [], $result['omitted'] );
		$this->assertSame( [ 'menu_submenu_layers_added', 'menu_submenu_layers_added' ], array_column( $result['warnings'], 'code' ) );
		$this->assertSame( [ 1, 2 ], array_column( $result['changes'], 'index' ) );
		$this->assertSame( [ 0 ], $result['changes'][0]['parent_path'] );
	}

	public function test_reconcile__keeps_layers_the_entry_already_has() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [
			$this->node( 'i1', 'e-menu-item' ),
			$this->node( 't1', 'e-menu-submenu-trigger' ),
			$this->node( 's1', 'e-menu-submenu' ),
		] ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['changes'] );
	}

	public function test_reconcile__refuses_turning_a_new_submenu_on_when_locked_and_keeps_the_rest() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ), $this->node( 't1', 'e-menu-submenu-trigger' ), $this->node( 's1', 'e-menu-submenu' ) ] ) ];

		// Act
		$result = $this->reconciler( true )->reconcile( $tree );

		// Assert
		$entry = $result['nodes'][0];
		$this->assertSame( [ 'e-menu-item' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertFalse( $entry['settings']['submenu']['value'] );
		$this->assertSame( 'menu_submenu_refused', $result['omitted'][0]['code'] );
		$this->assertSame( 'setting_reset', $result['omitted'][0]['action'] );
		$this->assertSame( 'e1', $result['omitted'][0]['element_id'] );
		$this->assertStringContainsString( 'Submenu creation is not available on this license', $result['omitted'][0]['reason'] );
	}

	public function test_reconcile__refuses_turning_an_existing_submenu_on_when_locked() {
		// Arrange
		$before = [ $this->entry( 'e1', false, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];
		$after = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];

		// Act
		$result = $this->reconciler( true )->reconcile( $after, $before );

		// Assert
		$this->assertFalse( $result['nodes'][0]['settings']['submenu']['value'] );
		$this->assertSame( 'menu_submenu_refused', $result['omitted'][0]['code'] );
	}

	public function test_reconcile__leaves_an_existing_submenu_alone_when_locked() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];

		// Act
		$result = $this->reconciler( true )->reconcile( $tree, $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
		$this->assertSame( [], $result['omitted'] );
		$this->assertSame( [], $result['changes'] );
	}

	public function test_reconcile__removes_the_layers_when_the_submenu_is_turned_off_even_when_locked() {
		// Arrange
		$layers = [ $this->node( 'i1', 'e-menu-item' ), $this->node( 't1', 'e-menu-submenu-trigger' ), $this->node( 's1', 'e-menu-submenu' ) ];
		$before = [ $this->entry( 'e1', true, $layers ) ];
		$after = [ $this->entry( 'e1', false, $layers ) ];

		// Act
		$result = $this->reconciler( true )->reconcile( $after, $before );

		// Assert
		$this->assertSame( [ 'e-menu-item' ], array_column( $result['nodes'][0]['elements'], 'elType' ) );
		$this->assertSame( [], $result['omitted'] );
		$this->assertSame( [ 'menu_submenu_layers_removed', 'menu_submenu_layers_removed' ], array_column( $result['warnings'], 'code' ) );
	}

	public function test_reconcile__does_not_touch_a_new_entry_whose_submenu_is_off() {
		// Arrange
		$tree = [ $this->entry( 'e1', false, [ $this->node( 'i1', 'e-menu-item' ), $this->node( 't1', 'e-menu-submenu-trigger' ) ] ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
	}

	public function test_reconcile__adds_the_indicator_layers_to_a_trigger_in_order() {
		// Arrange
		$tree = [ $this->node( 'tr', 'e-menu-submenu-trigger', [ 'show-indicator' => [ '$$type' => 'boolean', 'value' => true ] ] ) ];

		// Act
		$result = $this->reconciler( true )->reconcile( $tree );

		// Assert
		$this->assertSame( [ 'e-menu-submenu-trigger-closed', 'e-menu-submenu-trigger-open' ], array_column( $result['nodes'][0]['elements'], 'elType' ) );
		$this->assertSame( [], $result['omitted'] );
	}

	public function test_reconcile__removes_the_indicator_layers_when_the_indicator_is_turned_off() {
		// Arrange
		$layers = [ $this->node( 'c', 'e-menu-submenu-trigger-closed' ), $this->node( 'o', 'e-menu-submenu-trigger-open' ) ];
		$before = [ $this->node( 'tr', 'e-menu-submenu-trigger', [ 'show-indicator' => [ '$$type' => 'boolean', 'value' => true ] ], $layers ) ];
		$after = [ $this->node( 'tr', 'e-menu-submenu-trigger', [ 'show-indicator' => [ '$$type' => 'boolean', 'value' => false ] ], $layers ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $after, $before );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['elements'] );
	}

	public function test_reconcile__removes_supplied_indicator_layers_from_a_new_trigger_when_the_indicator_is_off() {
		// Arrange
		$layers = [ $this->node( 'c', 'e-menu-submenu-trigger-closed' ), $this->node( 'o', 'e-menu-submenu-trigger-open' ) ];
		$tree = [ $this->node( 'tr', 'e-menu-submenu-trigger', [ 'show-indicator' => [ '$$type' => 'boolean', 'value' => false ] ], $layers ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $tree );

		// Assert
		$this->assertSame( [], $result['nodes'][0]['elements'] );
		$this->assertSame( [ 'menu_submenu_layers_removed', 'menu_submenu_layers_removed' ], array_column( $result['warnings'], 'code' ) );
	}

	public function test_reconcile__keeps_indicator_layers_an_existing_trigger_already_had_while_the_indicator_is_off() {
		// Arrange
		$layers = [ $this->node( 'c', 'e-menu-submenu-trigger-closed' ), $this->node( 'o', 'e-menu-submenu-trigger-open' ) ];
		$before = [ $this->node( 'tr', 'e-menu-submenu-trigger', [ 'show-indicator' => [ '$$type' => 'boolean', 'value' => false ] ], $layers ) ];
		$after = $before;

		// Act
		$result = $this->reconciler( false )->reconcile( $after, $before );

		// Assert
		$this->assertSame( [ 'e-menu-submenu-trigger-closed', 'e-menu-submenu-trigger-open' ], array_column( $result['nodes'][0]['elements'], 'elType' ) );
	}

	public function test_reconcile__only_reconciles_inside_the_requested_element() {
		// Arrange
		$other = $this->entry( 'other', true, [ $this->node( 'i2', 'e-menu-item' ) ] );
		$target = $this->entry( 'target', true, [ $this->node( 'i1', 'e-menu-item' ) ] );
		$tree = [ $this->node( 'items', 'e-menu-items', [], [ $other, $target ] ) ];

		// Act
		$result = $this->reconciler( false )->reconcile( $tree, null, null, 'target' );

		// Assert
		$entries = $result['nodes'][0]['elements'];
		$this->assertCount( 1, $entries[0]['elements'] );
		$this->assertCount( 3, $entries[1]['elements'] );
	}

	public function test_reconcile__gives_added_layers_ids_through_the_id_generator() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];
		$counter = 0;
		$reconciler = new Menu_Submenu_Reconciler(
			false,
			$this->context_provider(),
			function ( array $element ) use ( &$counter ) {
				$element['id'] = 'new' . ++$counter;

				return $element;
			}
		);

		// Act
		$result = $reconciler->reconcile( $tree );

		// Assert
		$this->assertSame( [ 'i1', 'new1', 'new2' ], array_column( $result['nodes'][0]['elements'], 'id' ) );
	}

	public function test_reconcile__does_not_fail_on_an_element_type_that_is_not_registered_as_an_element() {
		// Arrange
		$tree = [ $this->entry( 'e1', true, [ $this->node( 'i1', 'e-menu-item' ) ] ) ];
		$reconciler = new Menu_Submenu_Reconciler( false, fn() => [ 'rules' => [], 'settings' => [] ] );

		// Act
		$result = $reconciler->reconcile( $tree );

		// Assert
		$this->assertSame( $tree, $result['nodes'] );
	}

	private function reconciler( bool $is_locked ): Menu_Submenu_Reconciler {
		return new Menu_Submenu_Reconciler( $is_locked, $this->context_provider() );
	}

	private function context_provider(): callable {
		$rule = fn( string $child_type, string $setting, array $position ) => [
			'child_type' => $child_type,
			'when' => [
				'relation' => 'and',
				'terms' => [ [ 'operator' => 'eq', 'path' => [ $setting ], 'value' => true ] ],
			],
			'position' => $position,
			'stash' => true,
			'default_model' => [ 'elType' => $child_type, 'settings' => [], 'elements' => [] ],
		];

		return function ( array $node ) use ( $rule ): array {
			$settings = array_map( fn( $prop ) => is_array( $prop ) ? ( $prop['value'] ?? null ) : $prop, $node['settings'] ?? [] );

			if ( 'e-menu-entry' === $node['elType'] ) {
				return [
					'rules' => [
						$rule( 'e-menu-submenu-trigger', 'submenu', [ 'kind' => 'after_type', 'value' => 'e-menu-item' ] ),
						$rule( 'e-menu-submenu', 'submenu', [ 'kind' => 'after_type', 'value' => 'e-menu-submenu-trigger' ] ),
					],
					'settings' => $settings,
				];
			}

			return [
				'rules' => [
					$rule( 'e-menu-submenu-trigger-closed', 'show-indicator', [ 'kind' => 'first' ] ),
					$rule( 'e-menu-submenu-trigger-open', 'show-indicator', [ 'kind' => 'after_type', 'value' => 'e-menu-submenu-trigger-closed' ] ),
				],
				'settings' => $settings,
			];
		};
	}

	private function entry( string $id, bool $submenu, array $children ): array {
		return $this->node( $id, 'e-menu-entry', [ 'submenu' => [ '$$type' => 'boolean', 'value' => $submenu ] ], $children );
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
