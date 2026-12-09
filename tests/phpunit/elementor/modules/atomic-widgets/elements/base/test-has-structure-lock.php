<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Elements\Base;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Heading\Atomic_Heading;
use Elementor\Modules\AtomicWidgets\Elements\Base\Structure_Lock;
use Elementor\Modules\AtomicWidgets\Elements\Div_Block\Div_Block;
use Elementor\Modules\AtomicWidgets\Elements\Flexbox\Flexbox;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Has_Structure_Lock extends Elementor_Test_Base {
	/**
	 * @dataProvider container_type_provider
	 */
	public function test_get_data_for_save__keeps_a_locked_structure( string $el_type ) {
		// Arrange.
		$element = $this->create_element( [
			'elType' => $el_type,
			Structure_Lock::KEY => true,
		] );

		// Act.
		$saved = $element->get_data_for_save();

		// Assert.
		$this->assertTrue( $saved[ Structure_Lock::KEY ] );
		$this->assertTrue( $element->get_raw_data()[ Structure_Lock::KEY ] );
	}

	/**
	 * @dataProvider container_type_provider
	 */
	public function test_get_data_for_save__omits_the_key_for_an_unlocked_container( string $el_type ) {
		// Arrange.
		$element = $this->create_element( [ 'elType' => $el_type ] );

		// Act.
		$saved = $element->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( Structure_Lock::KEY, $saved );
	}

	/**
	 * @dataProvider invalid_value_provider
	 */
	public function test_get_data_for_save__drops_a_non_boolean_lock( $value ) {
		// Arrange.
		$element = $this->create_element( [
			'elType' => Div_Block::get_element_type(),
			Structure_Lock::KEY => $value,
		] );

		// Act.
		$saved = $element->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( Structure_Lock::KEY, $saved );
	}

	public function test_get_data_for_save__ignores_the_lock_on_a_widget() {
		// Arrange.
		$element = $this->create_element( [
			'elType' => 'widget',
			'widgetType' => Atomic_Heading::get_element_type(),
			Structure_Lock::KEY => true,
		] );

		// Act.
		$saved = $element->get_data_for_save();

		// Assert.
		$this->assertArrayNotHasKey( Structure_Lock::KEY, $saved );
	}

	public function container_type_provider(): array {
		return [
			'div block' => [ Div_Block::get_element_type() ],
			'flexbox' => [ Flexbox::get_element_type() ],
		];
	}

	public function invalid_value_provider(): array {
		return [
			'false' => [ false ],
			'string' => [ 'yes' ],
			'integer' => [ 1 ],
		];
	}

	private function create_element( array $data ) {
		return Plugin::$instance->elements_manager->create_element_instance( array_merge( [
			'id' => 'lock-test',
			'settings' => [],
			'elements' => [],
		], $data ) );
	}
}
