<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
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

	public function test_build__reports_code_widgets_as_published() {
		// Act.
		$schema = Widget_Schema_Builder::build( $this->code_definition() );

		// Assert.
		$this->assertSame( Widgets_Definitions_Registry::STAGE_PUBLISHED, $schema['stage'] );
	}

	public function test_build__reports_in_progress_site_widgets() {
		// Arrange.
		$definition = Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::SITE_WIDGET_ID ) + [
			'source' => 'site',
			Widgets_Definitions_Registry::STAGE_KEY => Widgets_Definitions_Registry::STAGE_IN_PROGRESS,
		];

		// Act.
		$schema = Widget_Schema_Builder::build( $definition );

		// Assert.
		$this->assertSame( Widgets_Definitions_Registry::STAGE_IN_PROGRESS, $schema['stage'] );
	}

	public function test_build__leaves_slot_fields_out() {
		// Arrange.
		$slot_field = [
			'label' => 'Slot',
			'target' => [ 'part' => 'content' ],
		];
		$text_field = [
			'label' => 'Text',
			'target' => [
				'part' => 'title',
				'prop' => 'title',
			],
		];
		$definition = $this->code_definition();
		$definition['general'] = [
			[
				'section' => 'Content',
				'fields' => [ $slot_field, $text_field ],
			],
			[
				'repeater' => 'items',
				'label' => 'Items',
				'item' => 'item',
				'container' => 'items',
				'item_fields' => [ $slot_field, $text_field ],
			],
		];

		// Act.
		$schema = Widget_Schema_Builder::build( $definition );

		// Assert.
		$this->assertSame( [ [ 'section' => 'Content' ] + $text_field ], $schema['fields'] );
		$this->assertSame( [ $text_field ], $schema['repeaters'][0]['item_fields'] );
	}

	private function code_definition(): array {
		return Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ) + [
			'source' => 'code',
		];
	}
}
