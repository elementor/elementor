<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Pricing_Card\Pricing_Card;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Pricing_Card extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_pricing-card';

	public function test_registry__registers_the_pricing_card_in_the_atomic_elements_category() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( 'v4-elements', $definition['category'] );
		$this->assertSame( [ 'Card', 'Quick edit' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame( 'features', $definition['general'][1]['repeater'] );
	}

	public function test_render__a_new_copy_renders_its_content_and_default_preset() {
		// Arrange.
		$instance = ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root--card_style--plain', $html );
		$this->assertStringContainsString( 'Most popular', $html );
		$this->assertStringContainsString( 'Unlimited sites', $html );
		$this->assertStringContainsString( 'Get started', $html );
	}

	private function get_registered_definition(): array {
		return Module::get_active_registry()->get( Pricing_Card::ID );
	}

	private function render( array $element_data ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		ob_start();
		$element->print_element();

		return ob_get_clean();
	}
}
