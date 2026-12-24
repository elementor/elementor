<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg\Atomic_Svg;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Icon_Button extends Elementor_Test_Base {
	const CLASS_PREFIX = Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button';

	public function test_registry__registers_the_icon_button_with_its_style_section() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( [ 'Icon' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame(
			[ 'icon_position', null ],
			array_map( fn ( array $field ) => $field['id'] ?? null, $definition['style']['sections'][0]['fields'] )
		);
	}

	public function test_render__a_new_copy_renders_a_button_with_its_label_icon_and_default_preset() {
		// Arrange.
		$instance = ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( '<button', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root--icon_position--right', $html );
		$this->assertStringContainsString( 'Get started', $html );
		$this->assertMatchesRegularExpression( '/<svg[^>]*>\s*<path/', $html );
		$this->assertStringNotContainsString( Atomic_Svg::DEFAULT_SVG, $html );
	}

	public function test_render__a_chosen_icon_position_prints_its_class() {
		// Arrange.
		$instance = ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );
		$instance['widget']['values']['presets']['icon_position'] = 'left';

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root--icon_position--left', $html );
		$this->assertStringNotContainsString( self::CLASS_PREFIX . '__root--icon_position--right', $html );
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
