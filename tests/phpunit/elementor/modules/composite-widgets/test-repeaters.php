<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Repeaters extends TestCase {
	const PRICING_CARD = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/pricing-card.json';
	const FEATURES_REPEATER_INDEX = 1;

	public function test_get_entries__keeps_only_repeater_entries() {
		// Arrange.
		$definition = $this->pricing_card();

		// Act.
		$entries = Repeaters::get_entries( $definition );

		// Assert.
		$this->assertSame( [ self::FEATURES_REPEATER_INDEX ], array_keys( $entries ) );
		$this->assertSame( [ 'features' => 'feature' ], Repeaters::get_items_by_container( $definition ) );
	}

	public function test_get_prototype__defaults_to_the_first_template_item() {
		// Arrange.
		$definition = $this->pricing_card();
		$entry = $definition['general'][ self::FEATURES_REPEATER_INDEX ];

		// Act.
		$prototype = Repeaters::get_prototype( $definition, $entry );

		// Assert.
		$this->assertSame( $definition['template']['elements'][3]['elements'][0], $prototype );
	}

	public function test_get_prototype__prefers_the_entry_prototype() {
		// Arrange.
		$definition = $this->pricing_card();
		$entry = $definition['general'][ self::FEATURES_REPEATER_INDEX ];
		$entry['prototype'] = [
			'elType' => 'e-flexbox',
			'part' => 'feature',
		];

		// Act.
		$prototype = Repeaters::get_prototype( $definition, $entry );

		// Assert.
		$this->assertSame( $entry['prototype'], $prototype );
	}

	public function test_with_prototypes__sets_each_repeater_prototype_and_leaves_sections_alone() {
		// Arrange.
		$definition = $this->pricing_card();

		// Act.
		$stamped = Repeaters::with_prototypes( $definition );

		// Assert.
		$this->assertSame(
			$definition['template']['elements'][3]['elements'][0],
			$stamped['general'][ self::FEATURES_REPEATER_INDEX ]['prototype']
		);
		$this->assertSame( $definition['general'][0], $stamped['general'][0] );
	}

	public function test_get_items__returns_the_item_elements_of_the_container() {
		// Arrange.
		$definition = $this->pricing_card();
		$entry = $definition['general'][ self::FEATURES_REPEATER_INDEX ];

		// Act.
		$items = Repeaters::get_items( $definition['template'], $entry );

		// Assert.
		$this->assertCount( 2, $items );
		$this->assertSame( [ 'feature', 'feature' ], array_column( $items, 'part' ) );
	}

	public function test_get_repeated_part_names__is_the_item_and_its_parts_whatever_the_count() {
		// Arrange.
		$definition = $this->pricing_card();
		array_pop( $definition['template']['elements'][3]['elements'] );

		// Act.
		$names = Repeaters::get_repeated_part_names( $definition );

		// Assert.
		$this->assertSame( [ 'feature', 'feature_icon', 'feature_text' ], $names );
	}

	private function pricing_card(): array {
		return json_decode( file_get_contents( self::PRICING_CARD ), true );
	}
}
