<?php
namespace Elementor\Testing\Modules\Ai;

use Elementor\Modules\Ai\Angie_Plugin_Compatibility;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Angie_Plugin_Compatibility extends Elementor_Test_Base {

	private $original_get = [];

	private $original_active_plugins = [];

	public function setUp(): void {
		parent::setUp();

		remove_all_filters( 'pre_option_active_plugins' );
		$this->original_get = $_GET;
		$this->original_active_plugins = get_option( 'active_plugins', [] );
	}

	public function tearDown(): void {
		$_GET = $this->original_get;
		update_option( 'active_plugins', $this->original_active_plugins );
		remove_all_actions( 'activate_' . Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE );
		remove_all_actions( 'activate_other/other.php' );

		parent::tearDown();
	}

	public function test_prevent_angie_activation_hook__removes_angie_activation_callbacks() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$called = false;
		add_action( 'activate_' . Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, function() use ( &$called ) {
			$called = true;
		} );

		// Act
		$compatibility->prevent_angie_activation_hook( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE );
		do_action( 'activate_' . Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE );

		// Assert
		$this->assertFalse( $called );
	}

	public function test_prevent_angie_activation_hook__ignores_other_plugins() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$called = false;
		add_action( 'activate_other/other.php', function() use ( &$called ) {
			$called = true;
		} );

		// Act
		$compatibility->prevent_angie_activation_hook( 'other/other.php' );
		do_action( 'activate_other/other.php' );

		// Assert
		$this->assertTrue( $called );
	}

	public function test_deactivate_angie_after_activation__deactivates_angie_plugin() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		update_option( 'active_plugins', [ Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, 'other/other.php' ] );

		// Act
		$compatibility->deactivate_angie_after_activation( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE );

		// Assert
		$active_plugins = get_option( 'active_plugins', [] );
		$this->assertNotContains( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, $active_plugins );
		$this->assertContains( 'other/other.php', $active_plugins );
	}

	public function test_deactivate_angie_after_activation__deactivates_network_wide_angie_plugin() {
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Requires multisite.' );
		}

		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$original_sitewide = get_site_option( 'active_sitewide_plugins', [] );
		update_site_option( 'active_sitewide_plugins', [
			Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE => time(),
			'other/other.php' => time(),
		] );

		// Act
		$compatibility->deactivate_angie_after_activation( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, true );

		// Assert
		$sitewide_plugins = get_site_option( 'active_sitewide_plugins', [] );
		update_site_option( 'active_sitewide_plugins', $original_sitewide );
		$this->assertArrayNotHasKey( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, $sitewide_plugins );
		$this->assertArrayHasKey( 'other/other.php', $sitewide_plugins );
	}

	public function test_deactivate_angie_if_active__deactivates_active_angie_plugin() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		update_option( 'active_plugins', [ Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE ] );

		// Act
		$compatibility->deactivate_angie_if_active();

		// Assert
		$this->assertNotContains( Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, get_option( 'active_plugins', [] ) );
	}

	public function test_remove_activate_action_link__removes_activate_key() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$actions = [
			'activate' => '<a href="#">Activate</a>',
			'delete' => '<a href="#">Delete</a>',
		];

		// Act
		$result = $compatibility->remove_activate_action_link( $actions );

		// Assert
		$this->assertArrayNotHasKey( 'activate', $result );
		$this->assertArrayHasKey( 'delete', $result );
	}

	/**
	 * @dataProvider angie_admin_pages_provider
	 */
	public function test_redirect_angie_routes__redirects_angie_pages_to_elementor_home( string $page ) {
		// Arrange
		set_current_screen( 'dashboard' );
		$_GET['page'] = $page;
		$compatibility = $this->create_redirect_spy();

		// Act
		$compatibility->redirect_angie_routes();

		// Assert
		$this->assertTrue( $compatibility->redirected );
	}

	public function angie_admin_pages_provider(): array {
		return [
			'angie-app' => [ 'angie-app' ],
			'angie-consent' => [ 'angie-consent' ],
			'angie-mcp' => [ 'angie-mcp' ],
		];
	}

	public function test_redirect_angie_routes__does_not_redirect_non_angie_pages() {
		// Arrange
		set_current_screen( 'dashboard' );
		$_GET['page'] = 'elementor-home';
		$compatibility = $this->create_redirect_spy();

		// Act
		$compatibility->redirect_angie_routes();

		// Assert
		$this->assertFalse( $compatibility->redirected );
	}

	private function create_redirect_spy(): Angie_Plugin_Compatibility {
		return new class() extends Angie_Plugin_Compatibility {
			public bool $redirected = false;

			protected function redirect_to_elementor_home(): void {
				$this->redirected = true;
			}
		};
	}
}
