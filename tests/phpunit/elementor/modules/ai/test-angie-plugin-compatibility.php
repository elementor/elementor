<?php
namespace Elementor\Testing\Modules\Ai;

use Elementor\Modules\Ai\Angie_Plugin_Compatibility;
use Elementor\Modules\Ai\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Angie_Plugin_Compatibility extends Elementor_Test_Base {

	private $original_get = [];

	private $original_post = [];

	private $original_request = [];

	private $original_active_plugins = [];

	public function setUp(): void {
		parent::setUp();

		remove_all_filters( 'pre_option_active_plugins' );
		$this->original_get = $_GET;
		$this->original_post = $_POST;
		$this->original_request = $_REQUEST;
		$this->original_active_plugins = get_option( 'active_plugins', [] );
	}

	public function tearDown(): void {
		$_GET = $this->original_get;
		$_POST = $this->original_post;
		$_REQUEST = $this->original_request;
		update_option( 'active_plugins', $this->original_active_plugins );
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
		delete_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT );
		remove_all_actions( 'load-plugins.php' );
		remove_all_actions( 'wp_ajax_activate-plugin' );
		remove_all_filters( 'rest_request_before_callbacks' );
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

	public function test_block_angie_activation_request__redirects_single_activation() {
		// Arrange
		$_REQUEST['action'] = 'activate';
		$_REQUEST['plugin'] = Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE;
		$compatibility = $this->create_redirect_spy();

		// Act
		$compatibility->block_angie_activation_request();

		// Assert
		$this->assertTrue( $compatibility->redirected_to_plugins );
	}

	public function test_block_angie_activation_request__strips_angie_from_bulk_activation() {
		// Arrange
		$_REQUEST['action'] = 'activate-selected';
		$_POST['checked'] = [ Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE, 'other/other.php' ];
		$compatibility = new Angie_Plugin_Compatibility();

		// Act
		$compatibility->block_angie_activation_request();

		// Assert
		$this->assertSame( [ 'other/other.php' ], $_POST['checked'] );
	}

	public function test_block_angie_rest_activation__blocks_angie_activation() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$request = new \WP_REST_Request( 'POST', Angie_Plugin_Compatibility::ANGIE_REST_ROUTE );
		$request->set_param( 'status', 'active' );

		// Act
		$result = $compatibility->block_angie_rest_activation( null, [], $request );

		// Assert
		$this->assertInstanceOf( \WP_Error::class, $result );
		$this->assertSame( 'angie_plugin_activation_blocked', $result->get_error_code() );
	}

	public function test_block_angie_rest_activation__allows_other_plugins() {
		// Arrange
		$compatibility = new Angie_Plugin_Compatibility();
		$request = new \WP_REST_Request( 'POST', '/wp/v2/plugins/other/other' );
		$request->set_param( 'status', 'active' );

		// Act
		$result = $compatibility->block_angie_rest_activation( null, [], $request );

		// Assert
		$this->assertNull( $result );
	}

	public function test_render_deactivated_notice__renders_once_for_admin_and_clears_transient() {
		// Arrange
		$this->act_as_admin();
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
		$compatibility = new Angie_Plugin_Compatibility();
		update_option( 'active_plugins', [ Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE ] );
		$compatibility->deactivate_angie_if_active();

		// Act
		ob_start();
		$compatibility->render_deactivated_notice();
		$first_output = ob_get_clean();

		ob_start();
		$compatibility->render_deactivated_notice();
		$second_output = ob_get_clean();

		// Assert
		$this->assertStringContainsString( 'Elementor', $first_output );
		$this->assertStringContainsString( 'notice-info', $first_output );
		$this->assertSame( '', $second_output );
		$this->assertFalse( get_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT ) );
	}

	public function test_render_deactivated_notice__does_not_render_without_capability() {
		// Arrange
		$this->act_as_subscriber();
		set_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT, true, DAY_IN_SECONDS );
		$compatibility = new Angie_Plugin_Compatibility();

		// Act
		ob_start();
		$compatibility->render_deactivated_notice();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_register__blocks_activation_hooks_and_queues_one_time_notice() {
		// Arrange
		$this->act_as_admin();
		remove_all_actions( 'load-plugins.php' );
		remove_all_actions( 'wp_ajax_activate-plugin' );
		remove_all_filters( 'rest_request_before_callbacks' );
		$compatibility = $this->create_redirect_spy();
		$compatibility->register();
		$_REQUEST['action'] = 'activate';
		$_REQUEST['plugin'] = Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE;
		$rest_request = new \WP_REST_Request( 'POST', Angie_Plugin_Compatibility::ANGIE_REST_ROUTE );
		$rest_request->set_param( 'status', 'active' );

		// Act
		do_action( 'load-plugins.php' );
		$rest_result = apply_filters( 'rest_request_before_callbacks', null, [], $rest_request );

		// Assert
		$this->assertTrue( $compatibility->redirected_to_plugins );
		$this->assertTrue( (bool) get_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT ) );
		$this->assertInstanceOf( \WP_Error::class, $rest_result );
		$this->assertSame( 'angie_plugin_activation_blocked', $rest_result->get_error_code() );
		$this->assertSame( Angie_Plugin_Compatibility::EARLY_PRIORITY, has_action( 'wp_ajax_activate-plugin', [ $compatibility, 'block_angie_ajax_activation' ] ) );
		$this->assertSame( Angie_Plugin_Compatibility::EARLY_PRIORITY, has_action( 'init', [ $compatibility, 'deactivate_angie_if_active' ] ) );
		$this->assertFalse( has_action( 'plugins_loaded', [ $compatibility, 'deactivate_angie_if_active' ] ) );
	}

	/**
	 * @dataProvider core_version_provider
	 */
	public function test_is_supported_core_version__supports_4_5_prereleases_and_stable( string $version, bool $expected ) {
		// Act
		$result = Angie_Plugin_Compatibility::is_supported_core_version( $version );

		// Assert
		$this->assertSame( $expected, $result );
	}

	public function core_version_provider(): array {
		return [
			'older release' => [ '4.4.9', false ],
			'4.5.0 dev' => [ '4.5.0-dev', true ],
			'4.5.0 dev1' => [ '4.5.0-dev1', true ],
			'4.5.0 beta1' => [ '4.5.0-beta1', true ],
			'4.5.0 rc1' => [ '4.5.0-rc1', true ],
			'4.5.0 stable' => [ '4.5.0', true ],
			'newer release' => [ '4.6.0', true ],
		];
	}

	public function test_block_angie_ajax_activation__blocks_angie_plugin() {
		// Arrange
		$_POST['plugin'] = Angie_Plugin_Compatibility::ANGIE_PLUGIN_FILE;
		$compatibility = $this->create_redirect_spy();

		// Act
		$compatibility->block_angie_ajax_activation();

		// Assert
		$this->assertTrue( $compatibility->ajax_error_sent );
		$this->assertTrue( (bool) get_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT ) );
	}

	public function test_block_angie_ajax_activation__ignores_other_plugins() {
		// Arrange
		$_POST['plugin'] = 'other/other.php';
		$compatibility = $this->create_redirect_spy();

		// Act
		$compatibility->block_angie_ajax_activation();

		// Assert
		$this->assertFalse( $compatibility->ajax_error_sent );
		$this->assertFalse( get_transient( Angie_Plugin_Compatibility::DEACTIVATED_NOTICE_TRANSIENT ) );
	}

	private function create_redirect_spy(): Angie_Plugin_Compatibility {
		return new class() extends Angie_Plugin_Compatibility {
			public bool $redirected = false;

			public bool $redirected_to_plugins = false;

			public bool $ajax_error_sent = false;

			protected function redirect_to_elementor_home(): void {
				$this->redirected = true;
			}

			protected function redirect_to_plugins_page(): void {
				$this->redirected_to_plugins = true;
			}

			protected function send_ajax_activation_error(): void {
				$this->ajax_error_sent = true;
			}
		};
	}
}
