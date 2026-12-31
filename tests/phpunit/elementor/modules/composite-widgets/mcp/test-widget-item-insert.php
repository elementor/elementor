<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Item_Insert;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/closed-structure-factory.php';

class Test_Widget_Item_Insert extends Elementor_Test_Base {
	const REPEATER_ID = 'items';

	public function test_apply__adds_a_locked_item_with_new_ids_to_an_empty_list() {
		// Arrange.
		$root = $this->list_root();
		$root['elements'][0]['elements'] = [];

		// Act.
		$new_item = $this->add_item( $root );

		// Assert.
		$items = $root['elements'][0]['elements'];

		$this->assertCount( 1, $items );
		$this->assertSame( $new_item['new_item_id'], $items[0]['id'] );
		$this->assertSame( [], $new_item['linked_item_ids'] );
		$this->assertSame( 'item', $items[0]['part'] );
		$this->assertTrue( $items[0][ Widget_Instance_Factory::LOCKED_KEY ] );
		$this->assertTrue( $items[0]['elements'][0][ Widget_Instance_Factory::LOCKED_KEY ] );
		$this->assertNotEmpty( $items[0]['elements'][0]['id'] );
	}

	public function test_apply__appends_after_the_last_item_until_max() {
		// Arrange.
		$root = $this->list_root();
		$existing_ids = array_column( $root['elements'][0]['elements'], 'id' );

		// Act.
		$new_item = $this->add_item( $root );
		$full_root = $root;
		$over_max = $this->add_item( $root );

		// Assert.
		$this->assertSame( array_merge( $existing_ids, [ $new_item['new_item_id'] ] ), array_column( $full_root['elements'][0]['elements'], 'id' ) );
		$this->assertWPError( $over_max );
		$this->assertSame( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $over_max->get_error_code() );
		$this->assertSame( $full_root, $root );
	}

	/**
	 * @dataProvider linked_repeater_ids_provider
	 */
	public function test_apply__adds_the_paired_item_and_fills_a_shorter_follower( string $repeater_id ) {
		// Arrange.
		$root = $this->widget_root( Closed_Structure_Factory::TABS_WIDGET_ID );
		array_pop( $root['elements'][1]['elements'] );

		// Act.
		$new_item = $this->add_item( $root, $repeater_id );

		// Assert.
		$this->assertCount( 3, $root['elements'][0]['elements'] );
		$this->assertCount( 3, $root['elements'][1]['elements'] );
		$this->assertSame( $root['elements'][0]['elements'][2]['id'], $new_item['new_item_id'] );
		$this->assertSame( [ 'panels' => $root['elements'][1]['elements'][2]['id'] ], $new_item['linked_item_ids'] );
	}

	public function linked_repeater_ids_provider(): array {
		return [
			'leader' => [ 'tabs' ],
			'follower' => [ 'panels' ],
		];
	}

	public function test_apply__rejects_an_unknown_repeater_a_part_and_a_hidden_list() {
		// Arrange.
		$root = $this->list_root();
		$part = $root['elements'][0];
		$hidden_list_root = $root;
		$hidden_list_root['elements'] = [];

		// Act.
		$errors = [
			'one of this widget' => $this->add_item( $root, 'missing' ),
			'needs "repeater"' => $this->add_item( $root, null ),
			'not a composite widget root' => $this->add_item( $part ),
			'is hidden' => $this->add_item( $hidden_list_root ),
		];

		// Assert.
		foreach ( $errors as $message => $error ) {
			$this->assertWPError( $error );
			$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $error->get_error_code() );
			$this->assertStringContainsString( $message, $error->get_error_message() );
		}
	}

	private function add_item( array &$root, $repeater_id = self::REPEATER_ID ) {
		return Widget_Item_Insert::apply( $root, $root['id'], $repeater_id, Closed_Structure_Factory::make_registry() );
	}

	private function list_root(): array {
		return $this->widget_root( Closed_Structure_Factory::LIST_WIDGET_ID );
	}

	private function widget_root( string $widget_id ): array {
		return ( new Widget_Instance_Factory() )->create(
			Closed_Structure_Factory::make_registry()->get( $widget_id )
		);
	}
}
