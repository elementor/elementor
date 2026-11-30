<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use PHPUnit\Framework\TestCase;

class Test_Builder_Template_Part extends TestCase {

	public function test_build__without_part_keeps_existing_shape() {
		// Act.
		$element = Element_Builder::make( 'e-flexbox' )->build();
		$widget = Widget_Builder::make( 'e-paragraph' )->build();

		// Assert.
		$this->assertSame( [
			'elType' => 'e-flexbox',
			'settings' => [],
			'isLocked' => false,
			'editor_settings' => [],
			'elements' => [],
		], $element );

		$this->assertSame( [
			'elType' => 'widget',
			'widgetType' => 'e-paragraph',
			'settings' => [],
			'isLocked' => false,
			'editor_settings' => [],
		], $widget );
	}

	public function test_part__adds_top_level_part_without_id_or_widget_marker() {
		// Act.
		$widget = Widget_Builder::make( 'e-paragraph' )->part( 'label' )->build();

		// Assert.
		$this->assertSame( 'label', $widget['part'] );
		$this->assertArrayNotHasKey( 'id', $widget );
		$this->assertArrayNotHasKey( 'widget', $widget );
		$this->assertArrayNotHasKey( 'styles', $widget );
	}
}
