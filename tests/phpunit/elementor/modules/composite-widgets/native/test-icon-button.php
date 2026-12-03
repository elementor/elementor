<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Native;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg\Atomic_Svg;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Native\Icon_Button;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Icon_Button extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_icon-button';

	public function test_registry__registers_the_native_icon_button_with_its_style_sections() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( [ 'Button', 'Icon' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame( [ 'look', 'shape', 'size' ], array_column( $definition['style']['sections'][0]['fields'], 'id' ) );
	}

	public function test_render__a_new_copy_prints_its_default_preset_classes_label_and_icon() {
		// Arrange.
		$instance = ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root--look--filled', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root--shape--rounded', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__icon--size--m', $html );
		$this->assertStringContainsString( 'Get started', $html );
		$this->assertMatchesRegularExpression( '/<svg[^>]*>\s*<path/', $html );
		$this->assertStringNotContainsString( Atomic_Svg::DEFAULT_SVG, $html );
	}

	private function get_registered_definition(): array {
		return Module::get_active_registry()->get( Icon_Button::ID );
	}

	private function render( array $element_data ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		ob_start();
		$element->print_element();

		return ob_get_clean();
	}
}
