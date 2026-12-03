<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Nesting_Guard extends TestCase {

	public function test_collect_errors__allows_plain_nesting() {
		// Arrange
		$tree = [
			$this->node( 'a1', 'e-flexbox', [], [
				$this->node( 'a2', 'e-heading' ),
				$this->node( 'a3', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_errors__rejects_link_inside_link() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( 'inner', $errors[0] );
		$this->assertStringContainsString( 'outer', $errors[0] );
	}

	public function test_collect_errors__rejects_link_inside_container_with_anchor_tag() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-div-block', [ 'tag' => $this->string_prop( 'a' ) ], [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
	}

	public function test_collect_errors__rejects_link_inside_linked_menu_item() {
		// Arrange
		$tree = [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'item', 'e-menu-item', $this->linked(), [
					$this->node( 'button', 'e-button', $this->linked() ),
				] ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( 'button', $errors[0] );
	}

	public function test_collect_errors__allows_link_inside_unlinked_menu_item() {
		// Arrange
		$tree = [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'item', 'e-menu-item', [], [
					$this->node( 'button', 'e-button', $this->linked() ),
				] ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_errors__rejects_menu_inside_link() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'menu', 'e-menu' ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( 'menu', $errors[0] );
	}

	public function test_collect_errors__rejects_menu_inside_menu() {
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
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( 'inner', $errors[0] );
	}

	public function test_collect_errors__allows_menu_inside_submenu() {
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
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_errors__reads_widget_type_before_el_type() {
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
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertCount( 1, $errors );
	}

	public function test_collect_new_errors__ignores_violations_already_in_the_before_tree() {
		// Arrange
		$violating = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_new_errors( $violating, $violating );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_new_errors__reports_violations_introduced_by_the_change() {
		// Arrange
		$before = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button' ),
			] ),
		];
		$after = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_new_errors( $before, $after );

		// Assert
		$this->assertCount( 1, $errors );
	}

	public function test_collect_errors__ignores_empty_link_destination() {
		// Arrange
		$tree = [
			$this->node( 'outer', 'e-flexbox', [ 'link' => [ '$$type' => 'link', 'value' => [ 'destination' => null ] ] ], [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];

		// Act
		$errors = Nesting_Guard::collect_errors( $tree );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_insertion_errors__rejects_link_inserted_under_linked_ancestor() {
		// Arrange
		$document = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-flexbox' ),
			] ),
		];
		$inserted = [ $this->node( 'new', 'e-button', $this->linked() ) ];

		// Act
		$errors = Nesting_Guard::collect_insertion_errors( $document, 'inner', $inserted );

		// Assert
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( 'new', $errors[0] );
	}

	public function test_collect_insertion_errors__rejects_menu_inserted_under_menu() {
		// Arrange
		$document = [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'items', 'e-menu-items' ),
			] ),
		];
		$inserted = [ $this->node( 'new', 'e-menu' ) ];

		// Act
		$errors = Nesting_Guard::collect_insertion_errors( $document, 'items', $inserted );

		// Assert
		$this->assertCount( 1, $errors );
	}

	public function test_collect_insertion_errors__allows_insertion_at_document_root() {
		// Arrange
		$inserted = [ $this->node( 'new', 'e-menu' ) ];

		// Act
		$errors = Nesting_Guard::collect_insertion_errors( [], 'document', $inserted );

		// Assert
		$this->assertSame( [], $errors );
	}

	public function test_collect_insertion_errors__ignores_violations_already_in_the_ancestors() {
		// Arrange
		$document = [
			$this->node( 'outer', 'e-flexbox', $this->linked(), [
				$this->node( 'inner', 'e-button', $this->linked() ),
			] ),
		];
		$inserted = [ $this->node( 'new', 'e-heading' ) ];

		// Act
		$errors = Nesting_Guard::collect_insertion_errors( $document, 'outer', $inserted );

		// Assert
		$this->assertSame( [], $errors );
	}

	private function node( string $id, string $type, array $settings = [], array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => $type,
			'settings' => $settings,
			'elements' => $children,
		];
	}

	private function linked(): array {
		return [
			'link' => [
				'$$type' => 'link',
				'value' => [
					'destination' => [
						'$$type' => 'url',
						'value' => 'https://example.com',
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
