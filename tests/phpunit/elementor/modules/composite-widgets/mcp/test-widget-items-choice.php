<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Preset_Choice;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Root_Update;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/closed-structure-factory.php';

class Test_Widget_Items_Choice extends Elementor_Test_Base {
	const REPEATER_ID = 'items';
	const TEMPLATE_ITEM_COUNT = 2;

	public function test_update__fills_an_empty_list_with_locked_items() {
		// Arrange.
		$root = $this->list_root();
		$root['elements'][0]['elements'] = [];

		// Act.
		$result = $this->set_items( $root, [ self::REPEATER_ID => Closed_Structure_Factory::LIST_MAX_ITEMS ] );

		// Assert.
		$items = $root['elements'][0]['elements'];

		$this->assertNull( $result['error'] );
		$this->assertCount( Closed_Structure_Factory::LIST_MAX_ITEMS, $items );
		$this->assertSame(
			array_map( fn ( array $item ) => [ 'repeater' => self::REPEATER_ID, 'element_id' => $item['id'] ], $items ),
			$result['result'][ Widget_Root_Update::ADDED_ITEMS_KEY ]
		);
		$this->assertCount( Closed_Structure_Factory::LIST_MAX_ITEMS, array_unique( array_column( $items, 'id' ) ) );
		$this->assertSame( 'item', $items[0]['part'] );
		$this->assertTrue( $items[0][ Widget_Instance_Factory::LOCKED_KEY ] );
		$this->assertTrue( $items[0]['elements'][0][ Widget_Instance_Factory::LOCKED_KEY ] );
	}

	public function test_update__adds_only_the_missing_items_after_the_existing_ones() {
		// Arrange.
		$root = $this->list_root();
		$existing_items = $root['elements'][0]['elements'];

		// Act.
		$grown = $this->set_items( $root, [ self::REPEATER_ID => self::TEMPLATE_ITEM_COUNT + 1 ] );
		$grown_root = $root;
		$repeated = $this->set_items( $root, [ self::REPEATER_ID => self::TEMPLATE_ITEM_COUNT + 1 ] );

		// Assert.
		$items = $grown_root['elements'][0]['elements'];

		$this->assertSame( $existing_items, array_slice( $items, 0, self::TEMPLATE_ITEM_COUNT ) );
		$this->assertSame(
			[ [ 'repeater' => self::REPEATER_ID, 'element_id' => $items[ self::TEMPLATE_ITEM_COUNT ]['id'] ] ],
			$grown['result'][ Widget_Root_Update::ADDED_ITEMS_KEY ]
		);
		$this->assertNull( $repeated['error'] );
		$this->assertSame( [], $repeated['result'] );
		$this->assertSame( $grown_root, $root );
	}

	public function test_update__applies_presets_and_items_together() {
		// Arrange.
		$root = $this->list_root();

		// Act.
		$result = Widget_Root_Update::apply(
			$root,
			[
				'presets' => [ 'missing' => 'option' ],
				'items' => [ self::REPEATER_ID => Closed_Structure_Factory::LIST_MAX_ITEMS ],
			],
			$root['id'],
			Closed_Structure_Factory::make_registry()
		);

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertSame( [ Widget_Preset_Choice::PRESET_NOT_FOUND_WARNING ], $result['warnings']->codes() );
		$this->assertCount( Closed_Structure_Factory::LIST_MAX_ITEMS, $root['elements'][0]['elements'] );
	}

	/**
	 * @dataProvider invalid_items_provider
	 */
	public function test_update__rejects_invalid_items_and_changes_nothing( $items, string $message ) {
		// Arrange.
		$root = $this->list_root();
		$original = $root;

		// Act.
		$result = $this->set_items( $root, $items );

		// Assert.
		$this->assert_invalid( $result, $message );
		$this->assertSame( $original, $root );
	}

	public function invalid_items_provider(): array {
		return [
			'lower count' => [ [ self::REPEATER_ID => self::TEMPLATE_ITEM_COUNT - 1 ], 'action=delete' ],
			'over max' => [ [ self::REPEATER_ID => Closed_Structure_Factory::LIST_MAX_ITEMS + 1 ], 'from 1 to 3' ],
			'below min' => [ [ self::REPEATER_ID => Closed_Structure_Factory::LIST_MIN_ITEMS - 1 ], 'from 1 to 3' ],
			'not a number' => [ [ self::REPEATER_ID => '3' ], 'whole number' ],
			'unknown repeater' => [ [ self::REPEATER_ID => Closed_Structure_Factory::LIST_MAX_ITEMS, 'missing' => 1 ], 'Unknown repeater "missing"' ],
			'not a map' => [ 3, 'must map a repeater id' ],
		];
	}

	public function test_update__rejects_a_hidden_list() {
		// Arrange.
		$root = $this->list_root();
		$root['elements'] = [];

		// Act.
		$result = $this->set_items( $root, [ self::REPEATER_ID => 1 ] );

		// Assert.
		$this->assert_invalid( $result, 'is hidden' );
	}

	private function assert_invalid( array $result, string $message ): void {
		$this->assertWPError( $result['error'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result['error']->get_error_code() );
		$this->assertStringContainsString( $message, $result['error']->get_error_message() );
	}

	private function set_items( array &$root, $items ): array {
		return Widget_Root_Update::apply( $root, [ 'items' => $items ], $root['id'], Closed_Structure_Factory::make_registry() );
	}

	private function list_root(): array {
		return ( new Widget_Instance_Factory() )->create(
			Closed_Structure_Factory::make_registry()->get( Closed_Structure_Factory::LIST_WIDGET_ID )
		);
	}
}
