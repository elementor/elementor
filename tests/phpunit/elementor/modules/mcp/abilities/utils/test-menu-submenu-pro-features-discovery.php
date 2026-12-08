<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\Mcp\Abilities\Build_Composition\Xml_Parser;
use Elementor\Modules\Mcp\Abilities\Utils\Menu_Submenu_Pro_Features_Discovery;
use Elementor\Modules\Mcp\Abilities\Utils\Pro_Elements_Remover;
use Elementor\Modules\Mcp\Abilities\Utils\Pro_Features_Discovery_Registry;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Menu_Submenu_Pro_Features_Discovery extends Elementor_Test_Base {

	private $original_element_types;

	public function setUp(): void {
		parent::setUp();

		$this->original_element_types = $this->get_element_types_property()->getValue( Plugin::$instance->elements_manager );
	}

	public function tearDown(): void {
		remove_all_filters( 'elementor/atomic-widgets/menu/submenu/is_locked' );
		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, $this->original_element_types );

		parent::tearDown();
	}

	private function get_element_types_property(): \ReflectionProperty {
		$property = new \ReflectionProperty( Plugin::$instance->elements_manager, '_element_types' );
		$property->setAccessible( true );

		return $property;
	}

	public function test_supports_widget__covers_submenu_and_trigger_when_locked() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );

		// Act & Assert
		$this->assertTrue( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-menu-submenu' ) );
		$this->assertTrue( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-menu-submenu-trigger' ) );
		$this->assertFalse( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-menu-entry' ) );
		$this->assertFalse( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-heading' ) );
	}

	public function test_supports_widget__ignores_submenu_types_when_not_locked() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );

		// Act & Assert
		$this->assertFalse( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-menu-submenu' ) );
		$this->assertFalse( Menu_Submenu_Pro_Features_Discovery::supports_widget( 'e-menu-submenu-trigger' ) );
	}

	public function test_for_widget__returns_the_entitlement_message_as_a_license_error() {
		// Act
		$error = Menu_Submenu_Pro_Features_Discovery::for_widget();

		// Assert
		$this->assertSame( 'pro_license_required', $error->get_error_code() );
		$this->assertStringContainsString( 'Submenu creation is not available on this license', $error->get_error_message() );
		$this->assertSame( 403, $error->get_error_data()['status'] );
	}

	public function test_registry__resolves_the_submenu_types_to_this_discovery_when_locked() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );

		// Act
		$error = Pro_Features_Discovery_Registry::for_widget( 'e-menu-submenu' );

		// Assert
		$this->assertTrue( Pro_Features_Discovery_Registry::requires_pro( 'e-menu-submenu-trigger' ) );
		$this->assertSame( Menu_Submenu_Pro_Features_Discovery::for_widget()->get_error_message(), $error->get_error_message() );
	}

	public function test_registry__leaves_existing_submenus_readable_when_locked_but_still_blocks_creating_them() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		Plugin::$instance->elements_manager->get_element_types();
		$types = $this->get_element_types_property()->getValue( Plugin::$instance->elements_manager );
		unset( $types['e-menu-submenu'], $types['e-menu-submenu-trigger'] );
		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, $types );

		// Act & Assert
		$this->assertFalse( Pro_Features_Discovery_Registry::requires_pro_to_read( 'e-menu-submenu' ) );
		$this->assertFalse( Pro_Features_Discovery_Registry::requires_pro_to_read( 'e-menu-submenu-trigger' ) );
		$this->assertTrue( Pro_Features_Discovery_Registry::requires_pro( 'e-menu-submenu' ) );
		$this->assertTrue( Pro_Features_Discovery_Registry::requires_pro( 'e-menu-submenu-trigger' ) );
	}

	public function test_remover__removes_a_submenu_when_locked_and_reports_one_error() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		$xml_parser = new Xml_Parser();
		$dom = $xml_parser->parse( '<e-menu-entry><e-menu-item/><e-menu-submenu-trigger/><e-menu-submenu/></e-menu-entry>' );

		// Act
		$errors = ( new Pro_Elements_Remover( $xml_parser ) )->remove_and_collect_errors( $dom );

		// Assert
		$xml = $dom->saveXML();
		$this->assertCount( 1, $errors );
		$this->assertStringContainsString( '<e-menu-item', $xml );
		$this->assertStringNotContainsString( 'e-menu-submenu', $xml );
	}
}
