<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Interactions_Decoder;
use PHPUnit\Framework\TestCase;

class Test_Interactions_Decoder extends TestCase {

	public function test_decode__returns_arrays_as_is_and_decodes_json_strings() {
		// Arrange.
		$value = [ 'items' => [ [ 'a' => 1 ] ], 'version' => 1 ];

		// Act & Assert.
		$this->assertSame( $value, Interactions_Decoder::decode( $value ) );
		$this->assertSame( $value, Interactions_Decoder::decode( json_encode( $value ) ) );
	}

	public function test_decode__returns_null_for_invalid_input() {
		// Act & Assert.
		$this->assertNull( Interactions_Decoder::decode( '{not json' ) );
		$this->assertNull( Interactions_Decoder::decode( '"string"' ) );
		$this->assertNull( Interactions_Decoder::decode( null ) );
	}

	public function test_get_items__unwraps_plain_and_typed_item_lists() {
		// Arrange.
		$items = [ [ 'value' => 1 ] ];
		$typed = [ 'items' => [ '$$type' => 'array', 'value' => $items ] ];

		// Act & Assert.
		$this->assertSame( $items, Interactions_Decoder::get_items( [ 'items' => $items ] ) );
		$this->assertSame( $items, Interactions_Decoder::get_items( $typed ) );
		$this->assertSame( $items, Interactions_Decoder::get_items( json_encode( $typed ) ) );
	}

	public function test_get_items__returns_an_empty_list_for_anything_else() {
		// Act & Assert.
		$this->assertSame( [], Interactions_Decoder::get_items( null ) );
		$this->assertSame( [], Interactions_Decoder::get_items( [ 'items' => 'unexpected' ] ) );
		$this->assertSame( [], Interactions_Decoder::get_items( '{not json' ) );
	}
}
