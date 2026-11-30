<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Elementor\Modules\AtomicWidgets\Elements\Atomic_List\Atomic_List_Item_Marker\Atomic_List_Item_Marker;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group atomic-widgets
 */
class Test_Has_Element_Template_Context extends Elementor_Test_Base {
	public function test_build_template_context__extra_context_reaches_an_element_that_overrides_it() {
		// Arrange.
		$element = new class( [ 'id' => 'm1', 'settings' => [], 'elType' => 'e-list-item-marker' ] ) extends Atomic_List_Item_Marker {
			protected function get_template_extra_context(): array {
				return [ 'extra' => 'value' ];
			}
		};

		// Act.
		$context = $this->build_context( $element );

		// Assert.
		$this->assertSame( 'value', $context['extra'] );
		$this->assertSame( 'm1', $context['id'] );
	}

	public function test_build_template_context__core_keys_win_over_extra_context() {
		// Arrange.
		$element = new class( [ 'id' => 'm2', 'settings' => [], 'elType' => 'e-list-item-marker' ] ) extends Atomic_List_Item_Marker {
			protected function get_template_extra_context(): array {
				return [ 'id' => 'hijacked', 'type' => 'hijacked' ];
			}
		};

		// Act.
		$context = $this->build_context( $element );

		// Assert.
		$this->assertSame( 'm2', $context['id'] );
		$this->assertNotSame( 'hijacked', $context['type'] );
	}

	private function build_context( $element ): array {
		$method = new \ReflectionMethod( $element, 'build_template_context' );
		$method->setAccessible( true );

		return $method->invoke( $element );
	}
}
