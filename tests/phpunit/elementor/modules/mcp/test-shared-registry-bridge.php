<?php

namespace Elementor\Testing\Modules\Mcp;

use Elementor\Modules\Mcp\Module;
use Elementor\Plugin;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Shared_Registry_Bridge extends TestCase {

	public function test_composer_installs_mcp_composer_package(): void {
		$root = dirname( __DIR__, 5 );
		$package_root = $root . '/vendor/elementor/elementor-mcp-composer';

		$this->assertFileExists( $package_root . '/src/Mcp/Registry.php' );
		$this->assertFileExists( $package_root . '/src/Mcp/Server_Bootstrap.php' );
		$this->assertFileExists( $package_root . '/src/Admin/Page.php' );
		$this->assertFileExists( $package_root . '/assets/build/mcp-page.js' );
		$this->assertFileExists( $package_root . '/runner.php' );
	}

	public function test_composer_lock_pins_mcp_composer_1_0_4_or_higher(): void {
		$lock = json_decode( (string) file_get_contents( dirname( __DIR__, 5 ) . '/composer.lock' ), true );
		$packages = $lock['packages'] ?? [];

		foreach ( $packages as $package ) {
			if ( 'elementor/elementor-mcp-composer' !== ( $package['name'] ?? '' ) ) {
				continue;
			}

			$this->assertTrue( version_compare( $package['version'], '1.0.4', '>=' ), "Expected version >= 1.0.4, got {$package['version']}" );
			return;
		}

		$this->fail( 'elementor/elementor-mcp-composer was not found in composer.lock.' );
	}

	public function test_build_copies_mcp_composer_into_plugin_artifact(): void {
		$source = file_get_contents(
			dirname( __DIR__, 5 ) . '/scripts/vite/shared/plugin-files.mjs'
		);

		$this->assertStringContainsString( "'vendor/elementor/elementor-mcp-composer/**'", $source );
	}

	public function test_editor_one_mcp_menu_uses_home_menu_and_extension_icon(): void {
		$source = file_get_contents(
			dirname( __DIR__, 5 ) . '/modules/mcp/admin-menu-items/editor-one-mcp-menu.php'
		);

		$this->assertStringContainsString( 'Page::instance()', $source );
		$this->assertStringContainsString( 'ELEMENTOR_HOME_MENU_SLUG', $source );
		$this->assertStringContainsString( "'extension'", $source );
		$this->assertStringContainsString( 'return 25;', $source );
	}

	public function test_connector_page_is_always_registered_when_mcp_is_active(): void {
		$module_source = file_get_contents(
			dirname( __DIR__, 5 ) . '/modules/mcp/module.php'
		);

		$this->assertStringNotContainsString( 'mcp_connector', $module_source );
		$this->assertStringNotContainsString( 'is_connector_page_active', $module_source );
		$this->assertStringContainsString( '$menu_data_provider->register_menu(', $module_source );
		$this->assertStringContainsString( 'new Editor_One_Mcp_Menu()', $module_source );

		$menu_source = file_get_contents(
			dirname( __DIR__, 5 ) . '/modules/mcp/admin-menu-items/editor-one-mcp-menu.php'
		);

		$this->assertStringContainsString( 'return true;', $menu_source );
		$this->assertStringNotContainsString( 'is_connector_page_active', $menu_source );
	}

	public function test_shared_registry_slugs_are_collected_when_the_mcp_server_boots(): void {
		if ( ! Module::is_mcp_server_active() ) {
			$this->markTestSkipped( 'The MCP server is not active in this environment.' );
		}

		$module = Plugin::$instance->modules_manager->get_modules( 'mcp' );

		$this->assertInstanceOf( Module::class, $module );

		// Collecting the slugs builds every ability definition, so it must not run on every request.
		$this->assertFalse( has_action( 'init', [ $module, 'register_shared_registry_slugs' ] ) );

		// It must run before Server_Bootstrap creates the server at the default priority (10).
		$this->assertSame( 5, has_action( 'mcp_adapter_init', [ $module, 'register_shared_registry_slugs' ] ) );
	}

	public function test_proxy_and_ability_hooks_register_when_mcp_server_is_inactive(): void {
		// Arrange
		global $wp_filter, $wp_rest_server;

		$hooks_to_isolate = [
			'rest_api_init',
			'parse_request',
			'elementor/mcp/pre_execute_guard',
			'elementor/mcp/ability/is_available',
			'mcp_adapter_init',
			'wp_abilities_api_init',
		];

		$saved_filters = [];
		foreach ( $hooks_to_isolate as $hook ) {
			$saved_filters[ $hook ] = $wp_filter[ $hook ] ?? null;
			unset( $wp_filter[ $hook ] );
		}

		$previous_rest_server = $wp_rest_server;
		$wp_rest_server = new \WP_REST_Server();

		add_filter( 'elementor/mcp/is_server_active', '__return_false' );

		try {
			// Act
			$module = new Module();
			do_action( 'rest_api_init' );
			$routes = $wp_rest_server->get_routes();

			// Assert
			$this->assertFalse( Module::is_mcp_server_active() );
			$this->assertArrayHasKey( '/elementor/v1/mcp-proxy', $routes );
			$this->assertTrue( $this->has_hook_for_class( 'parse_request', \Elementor\Modules\Mcp\Preview\Public_Preview_Handler::class ) );
			$this->assertTrue( $this->has_hook_for_class( 'elementor/mcp/pre_execute_guard', \Elementor\Modules\Mcp\Utils\Editor_Sync_State::class ) );
			$this->assertTrue( $this->has_hook_for_class( 'elementor/mcp/ability/is_available', \Elementor\Modules\Mcp\Abilities\Ability_Hooks::class ) );
			$this->assertFalse( has_action( 'mcp_adapter_init', [ $module, 'register_shared_registry_slugs' ] ) );
			$this->assertFalse( has_action( 'wp_abilities_api_init', [ $module, 'register_abilities' ] ) );
		} finally {
			remove_filter( 'elementor/mcp/is_server_active', '__return_false' );
			$wp_rest_server = $previous_rest_server;

			foreach ( $saved_filters as $hook => $filter ) {
				if ( null === $filter ) {
					unset( $wp_filter[ $hook ] );
				} else {
					$wp_filter[ $hook ] = $filter;
				}
			}
		}
	}

	private function has_hook_for_class( string $hook_name, string $class_name ): bool {
		global $wp_filter;

		if ( empty( $wp_filter[ $hook_name ] ) ) {
			return false;
		}

		foreach ( $wp_filter[ $hook_name ]->callbacks as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				$fn = $callback['function'] ?? null;

				if ( is_array( $fn ) && isset( $fn[0] ) && $fn[0] instanceof $class_name ) {
					return true;
				}
			}
		}

		return false;
	}

	public function test_editor_one_mcp_menu_registers_after_submissions(): void {
		$source = file_get_contents(
			dirname( __DIR__, 5 ) . '/modules/mcp/module.php'
		);

		$this->assertStringContainsString(
			"add_action( 'elementor/editor-one/menu/register', [ \$this, 'register_editor_one_menu' ], Editor_One_Mcp_Menu::REGISTER_PRIORITY_AFTER_SUBMISSIONS );",
			$source
		);

		$menu_source = file_get_contents(
			dirname( __DIR__, 5 ) . '/modules/mcp/admin-menu-items/editor-one-mcp-menu.php'
		);

		$this->assertStringContainsString( 'const REGISTER_PRIORITY_AFTER_SUBMISSIONS = 11;', $menu_source );
	}
}
