<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Mcp\Widget_Schema_Builder;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';

class Test_Widget_Schema_Builder extends TestCase {

	public function test_build__includes_description_when_present() {
		// Arrange.
		$definition = $this->code_definition();
		$definition['description'] = 'Card with a title and a content slot.';

		// Act.
		$schema = Widget_Schema_Builder::build( $definition );

		// Assert.
		$this->assertSame( $definition['description'], $schema['description'] );
	}

	public function test_build__omits_description_when_missing() {
		// Arrange.
		$definition = $this->code_definition();

		// Act.
		$schema = Widget_Schema_Builder::build( $definition );

		// Assert.
		$this->assertArrayNotHasKey( 'description', $schema );
	}

	private function code_definition(): array {
		return Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ) + [
			'source' => 'code',
		];
	}
}
