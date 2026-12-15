<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Controls;

use Elementor\Modules\AtomicWidgets\Controls\Base\Element_Control_Base;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Element_Control_Base extends Elementor_Test_Base {

	public function test_json_serialize__without_label_or_meta_serializes_empty_values() {
		// Arrange.
		$control = $this->make_control();

		// Act.
		$serialized = $control->jsonSerialize();

		// Assert.
		$this->assertSame( [
			'type' => 'element-control',
			'value' => [
				'label' => '',
				'meta' => [],
				'type' => 'mock-element-control',
				'props' => [],
			],
		], $serialized );
	}

	public function test_json_serialize__keeps_the_label_and_meta_that_were_set() {
		// Arrange.
		$control = $this->make_control()
			->set_label( 'Edit' )
			->set_meta( [ 'layout' => 'custom' ] );

		// Act.
		$serialized = $control->jsonSerialize();

		// Assert.
		$this->assertSame( 'Edit', $serialized['value']['label'] );
		$this->assertSame( [ 'layout' => 'custom' ], $serialized['value']['meta'] );
	}

	private function make_control(): Element_Control_Base {
		return new class() extends Element_Control_Base {
			public function get_type(): string {
				return 'mock-element-control';
			}

			public function get_props(): array {
				return [];
			}
		};
	}
}
