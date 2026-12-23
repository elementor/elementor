<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Empty_Slots extends Elementor_Test_Base {
	const WIDGET = [
		'id' => Icon_Button::ID,
		'version' => 1,
	];

	/**
	 * @dataProvider rendered_ids_provider
	 */
	public function test_render( array $children, array $expected_ids ) {
		// Arrange.
		$root = array_merge( $this->container( 'root', $children, [ 'part' => 'root' ] ), [ 'widget' => self::WIDGET ] );

		// Act.
		$html = $this->render( $root );

		// Assert.
		preg_match_all( '/data-interaction-id="([^"]+)"/', $html, $matches );
		$this->assertSame( $expected_ids, $matches[1] );
	}

	public function rendered_ids_provider(): array {
		$slot = $this->container( 'slot', [], [
			'part' => 'slot',
			'slot' => true,
		] );
		$filled_slot = array_merge( $slot, [ 'elements' => [ $this->container( 'content' ) ] ] );
		$decoration = $this->container( 'shape', [], [ 'part' => 'shape' ] );
		$row = fn ( array $children ) => $this->container( 'row', $children, [ 'part' => 'row' ] );

		return [
			'an empty slot is left out, the root stays' => [ [ $slot ], [ 'root' ] ],
			'a filled slot stays' => [ [ $filled_slot ], [ 'root', 'slot', 'content' ] ],
			'a part with only empty slots is left out' => [ [ $row( [ $slot ] ) ], [ 'root' ] ],
			'a part with anything else keeps its row' => [ [ $row( [ $decoration, $slot ] ) ], [ 'root', 'row', 'shape' ] ],
			'an empty container that is not a slot stays' => [ [ $decoration ], [ 'root', 'shape' ] ],
		];
	}

	private function container( string $id, array $children = [], array $markers = [] ): array {
		return array_merge( [
			'id' => $id,
			'elType' => 'e-flexbox',
			'settings' => [],
			'elements' => $children,
		], $markers );
	}

	private function render( array $element_data ): string {
		ob_start();
		Plugin::$instance->elements_manager->create_element_instance( $element_data )->print_element();

		return ob_get_clean();
	}
}
