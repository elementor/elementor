<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Instance\Widget_Part_Index;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Part_Index extends TestCase {
	const PREFIX = 'card';

	public function test_add__indexes_plain_parts_and_each_repeater_item_under_the_prefix() {
		// Arrange.
		$root = $this->template();
		$index = [];

		// Act.
		$taken = Widget_Part_Index::add( $index, $root, $this->definition(), self::PREFIX );

		// Assert.
		$this->assertSame( [], $taken );
		$this->assertSame(
			[ 'card.root', 'card.title', 'card.features', 'card.features.0.feature', 'card.features.0.label', 'card.features.1.feature', 'card.features.1.label' ],
			array_keys( $index )
		);
	}

	public function test_add__without_a_prefix_uses_the_bare_part_keys() {
		// Arrange.
		$root = $this->template();
		$index = [];

		// Act.
		Widget_Part_Index::add( $index, $root, $this->definition(), '' );

		// Assert.
		$this->assertSame( [ 'root', 'title', 'features', 'features.0.feature', 'features.0.label', 'features.1.feature', 'features.1.label' ], array_keys( $index ) );
	}

	public function test_add__writes_through_to_the_root() {
		// Arrange.
		$root = $this->template();
		$index = [];
		Widget_Part_Index::add( $index, $root, $this->definition(), '' );

		// Act.
		$index['features.1.label']['settings'] = [ 'paragraph' => 'Second' ];

		// Assert.
		$this->assertSame( [ 'paragraph' => 'Second' ], $root['elements'][1]['elements'][1]['elements'][0]['settings'] );
		$this->assertArrayNotHasKey( 'settings', $root['elements'][1]['elements'][0]['elements'][0] );
	}

	public function test_add__returns_the_keys_already_in_the_index() {
		// Arrange.
		$root = $this->template();
		$existing = [ 'type' => 'other' ];
		$index = [ 'card.title' => &$existing ];

		// Act.
		$taken = Widget_Part_Index::add( $index, $root, $this->definition(), self::PREFIX );

		// Assert.
		$this->assertSame( [ 'card.title' ], $taken );
		$this->assertSame( [ 'type' => 'other' ], $index['card.title'] );
	}

	private function definition(): array {
		return [
			'template' => $this->template(),
			'general' => [
				[
					'repeater' => 'features',
					'label' => 'Features',
					'item' => 'feature',
					'container' => 'features',
					'item_fields' => [],
				],
			],
		];
	}

	private function template(): array {
		return [
			'elType' => 'e-flexbox',
			'part' => 'root',
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'part' => 'title',
				],
				[
					'elType' => 'e-flexbox',
					'part' => 'features',
					'elements' => [ $this->feature(), $this->feature() ],
				],
			],
		];
	}

	private function feature(): array {
		return [
			'elType' => 'e-flexbox',
			'part' => 'feature',
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'e-paragraph',
					'part' => 'label',
				],
			],
		];
	}
}
