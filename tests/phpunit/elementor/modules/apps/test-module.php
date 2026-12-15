<?php
namespace Elementor\Tests\Phpunit\Elementor\Modules\Apps;

use Elementor\Modules\Apps\Module;
use Elementor\Modules\EditorOne\Classes\Menu_Config;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Module extends Elementor_Test_Base {
	public function tearDown(): void {
		unset( $_GET['tab'] );
		remove_all_filters( 'wp_redirect' );

		parent::tearDown();
	}

	public function test_add_elementor_plugin_install_tab__adds_by_elementor_tab() {
		// Arrange
		$tabs = [ 'featured' => 'Featured' ];

		// Act
		$result = $this->get_apps_module()->add_elementor_plugin_install_tab( $tabs );

		// Assert
		$this->assertSame( 'By Elementor', $result['elementor'] );
		$this->assertSame( 'Featured', $result['featured'] );
	}

	public function test_install_plugins_tabs__includes_by_elementor_tab() {
		// Act
		$tabs = apply_filters( 'install_plugins_tabs', [] );

		// Assert
		$this->assertArrayHasKey( 'elementor', $tabs );
	}

	public function test_maybe_open_elementor_tab__redirects_to_elementor_home() {
		// Arrange
		$_GET['tab'] = 'elementor';

		add_filter( 'wp_redirect', function( $location ) {
			throw new \Exception( $location );
		} );

		// Act & Assert
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( Menu_Config::get_elementor_home_url() );
		$this->get_apps_module()->maybe_open_elementor_tab();
	}

	public function test_maybe_open_elementor_tab__does_not_redirect_for_other_tabs() {
		// Arrange
		$_GET['tab'] = 'featured';
		$redirected = false;

		add_filter( 'wp_redirect', function( $location ) use ( &$redirected ) {
			$redirected = true;

			return $location;
		} );

		// Act
		$this->get_apps_module()->maybe_open_elementor_tab();

		// Assert
		$this->assertFalse( $redirected );
	}

	private function get_apps_module(): Module {
		$module = Plugin::$instance->modules_manager->get_modules( 'apps' );

		$this->assertInstanceOf( Module::class, $module );

		return $module;
	}
}
