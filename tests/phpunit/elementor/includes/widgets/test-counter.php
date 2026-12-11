<?php

namespace Elementor\Tests\Phpunit\Includes\Widgets;

use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Counter extends Elementor_Test_Base {

	private function create_counter( array $settings ) {
		return Plugin::$instance->elements_manager->create_element_instance(
			[
				'id' => 'counter-widget',
				'elType' => 'widget',
				'settings' => $settings,
				'widgetType' => 'counter',
			]
		);
	}

	public function test_render_markdown__with_zero_ending_number_and_title() {
		$widget = $this->create_counter(
			[
				'ending_number' => 0,
				'title' => 'Open tickets',
			]
		);

		$this->assertEquals( '0 - Open tickets', $widget->render_markdown() );
	}

	public function test_render_markdown__with_zero_ending_number_and_no_title() {
		$widget = $this->create_counter( [ 'ending_number' => 0 ] );

		$this->assertEquals( '0', $widget->render_markdown() );
	}

	public function test_render_markdown__with_empty_value_and_title() {
		$widget = $this->create_counter(
			[
				'ending_number' => '',
				'prefix' => '',
				'suffix' => '',
				'title' => '',
			]
		);

		$this->assertEquals( '', $widget->render_markdown() );
	}
}
