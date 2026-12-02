<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\ClosedStructure\Repeater_Item_Edits;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Repeater_Item_Edits extends TestCase {
	const PRICING_CARD = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/pricing-card.json';
	const FEATURES_INDEX = 3;

	public function test_find_item__finds_an_item_in_its_container_only() {
		// Arrange.
		$definition = $this->pricing_card();
		$root = $definition['template'];
		$container = $root['elements'][ self::FEATURES_INDEX ];
		$item = $container['elements'][0];
		$item_part = $item['elements'][0];

		// Act.
		$found = Repeater_Item_Edits::find_item( [ $root, $container, $item ], $definition );
		$part = Repeater_Item_Edits::find_item( [ $root, $container, $item, $item_part ], $definition );
		$too_short = Repeater_Item_Edits::find_item( [ $container, $item ], $definition );

		// Assert.
		$this->assertSame( 'features', $found['entry']['repeater'] );
		$this->assertSame( $container, $found['container'] );
		$this->assertSame( $item, $found['element'] );
		$this->assertNull( $part );
		$this->assertNull( $too_short );
	}

	public function test_get_item_ids__maps_each_item_with_an_id_to_its_repeater() {
		// Arrange.
		$definition = $this->pricing_card();
		$root = $definition['template'];
		$root['elements'][ self::FEATURES_INDEX ]['elements'][0]['id'] = 'first';
		$root['elements'][ self::FEATURES_INDEX ]['elements'][1]['id'] = 'second';

		// Act.
		$item_ids = Repeater_Item_Edits::get_item_ids( $root, $definition );

		// Assert.
		$this->assertSame( [ 'first' => 'features', 'second' => 'features' ], $item_ids );
	}

	private function pricing_card(): array {
		return json_decode( file_get_contents( self::PRICING_CARD ), true );
	}
}
