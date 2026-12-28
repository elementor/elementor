<?php
namespace Elementor\Testing\Core\Base\Elements_Iteration_Actions;

use Elementor\Core\Base\Elements_Iteration_Actions\Assets;
use Elementor\Element_Base;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Assets extends Elementor_Test_Base {
	/**
	 * @dataProvider provide_element_dependencies
	 */
	public function test_element_action__collects_available_dependencies( $script_depends, $global_scripts, $style_depends, array $expected_assets ) {
		// Arrange.
		$element = $this->createMock( Element_Base::class );
		$element->method( 'get_active_settings' )->willReturn( [] );
		$element->method( 'get_controls' )->willReturn( [] );
		$element->method( 'get_style_depends' )->willReturn( $style_depends );
		$element->method( 'get_script_depends' )->willReturn( $script_depends );
		$element->method( 'get_global_scripts' )->willReturn( $global_scripts );

		$assets = ( new \ReflectionClass( Assets::class ) )->newInstanceWithoutConstructor();
		$page_assets = new \ReflectionProperty( Assets::class, 'page_assets' );
		$page_assets->setAccessible( true );

		// Act.
		$assets->element_action( $element );

		// Assert.
		$this->assertSame( $expected_assets, $page_assets->getValue( $assets ) );
	}

	public function provide_element_dependencies(): array {
		return [
			'null widget scripts' => [ null, [ 'elementor-frontend' ], [ 'widget-style' ], [
				'styles' => [ 'widget-style' ],
				'scripts' => [ 'elementor-frontend' ],
			] ],
			'null global scripts' => [ [ 'widget-script' ], null, [ 'widget-style' ], [
				'styles' => [ 'widget-style' ],
				'scripts' => [ 'widget-script' ],
			] ],
			'duplicate script handles' => [ [ 'widget-script', 'elementor-frontend' ], [ 'elementor-frontend' ], [ 'widget-style' ], [
				'styles' => [ 'widget-style' ],
				'scripts' => [ 'widget-script', 'elementor-frontend' ],
			] ],
			'both script dependencies null' => [ null, null, [ 'widget-style' ], [
				'styles' => [ 'widget-style' ],
			] ],
			'null widget scripts and styles' => [ null, [ 'elementor-frontend' ], null, [
				'scripts' => [ 'elementor-frontend' ],
			] ],
		];
	}
}
