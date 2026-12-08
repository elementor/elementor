<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Instance\Repeater_Item_Count;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Repeater_Item_Count extends TestCase {
	const PRICING_CARD = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/pricing-card.json';
	const FEATURES_INDEX = 3;
	const NEW_ITEM_ID = 'new';

	public function test_apply__keeps_the_first_template_items_when_fewer_are_asked() {
		// Arrange.
		$definition = $this->pricing_card();
		$template_items = $this->features( $definition['template'] );

		// Act.
		$root = Repeater_Item_Count::apply( $definition['template'], $definition, [ 'features' => 1 ], [ $this, 'create_item' ] );

		// Assert.
		$this->assertSame( [ $template_items[0] ], $this->features( $root ) );
	}

	public function test_apply__adds_prototype_copies_after_the_last_item() {
		// Arrange.
		$definition = $this->pricing_card();
		$definition['template']['elements'][ self::FEATURES_INDEX ]['elements'][] = [
			'elType' => 'e-paragraph',
			'part' => 'features_note',
		];
		$template_count = count( $this->features( $definition['template'] ) );
		$target_count = $template_count + 2;

		// Act.
		$root = Repeater_Item_Count::apply( $definition['template'], $definition, [ 'features' => $target_count ], [ $this, 'create_item' ] );

		// Assert.
		$children = $root['elements'][ self::FEATURES_INDEX ]['elements'];

		$this->assertCount( $target_count, $this->features( $root ) );
		$this->assertSame( [ self::NEW_ITEM_ID, self::NEW_ITEM_ID ], array_column( array_slice( $children, $template_count, 2 ), 'id' ) );
		$this->assertSame( 'features_note', end( $children )['part'] );
	}

	public function test_apply__ignores_unknown_repeaters() {
		// Arrange.
		$definition = $this->pricing_card();

		// Act.
		$root = Repeater_Item_Count::apply( $definition['template'], $definition, [ 'missing' => 1 ], [ $this, 'create_item' ] );

		// Assert.
		$this->assertSame( $definition['template'], $root );
	}

	public function create_item( array $prototype ): array {
		return array_merge( $prototype, [ 'id' => self::NEW_ITEM_ID ] );
	}

	private function features( array $root ): array {
		return array_values( array_filter(
			$root['elements'][ self::FEATURES_INDEX ]['elements'],
			fn ( $child ) => 'feature' === ( $child['part'] ?? null )
		) );
	}

	private function pricing_card(): array {
		return json_decode( file_get_contents( self::PRICING_CARD ), true );
	}
}
