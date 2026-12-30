<?php
namespace Elementor\Modules\Ai;

use Elementor\Modules\EditorOne\Classes\Menu_Config;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Angie_Plugin_Compatibility {

	const ANGIE_PLUGIN_FILE = 'angie/angie.php';

	const MIN_CORE_VERSION = '4.5.0-dev';

	const ANGIE_REST_ROUTE = '/wp/v2/plugins/angie/angie';

	const DEACTIVATED_NOTICE_TRANSIENT = 'elementor_angie_plugin_deactivated_notice';

	const ANGIE_ADMIN_PAGES = [
		'angie-app',
		'angie-consent',
		'angie-mcp',
	];

	const EARLY_PRIORITY = 1;

	public static function is_supported_core_version( string $version = ELEMENTOR_VERSION ): bool {
		return version_compare( $version, self::MIN_CORE_VERSION, '>=' );
	}

	public function register(): void {
		add_action( 'load-plugins.php', [ $this, 'block_angie_activation_request' ], self::EARLY_PRIORITY );
		add_action( 'wp_ajax_activate-plugin', [ $this, 'block_angie_ajax_activation' ], self::EARLY_PRIORITY );
		add_filter( 'rest_request_before_callbacks', [ $this, 'block_angie_rest_activation' ], self::EARLY_PRIORITY, 3 );
		add_action( 'activate_plugin', [ $this, 'prevent_angie_activation_hook' ], self::EARLY_PRIORITY, 1 );
		add_action( 'activated_plugin', [ $this, 'deactivate_angie_after_activation' ], self::EARLY_PRIORITY, 2 );
		add_action( 'init', [ $this, 'deactivate_angie_if_active' ], self::EARLY_PRIORITY );
		add_action( 'admin_init', [ $this, 'deactivate_angie_if_active' ], self::EARLY_PRIORITY );
		add_action( 'admin_menu', [ $this, 'redirect_angie_routes' ], self::EARLY_PRIORITY );
		add_action( 'admin_notices', [ $this, 'render_deactivated_notice' ] );
		add_action( 'network_admin_notices', [ $this, 'render_deactivated_notice' ] );
		add_filter( 'plugin_action_links_' . self::ANGIE_PLUGIN_FILE, [ $this, 'remove_activate_action_link' ] );
		add_filter( 'network_admin_plugin_action_links_' . self::ANGIE_PLUGIN_FILE, [ $this, 'remove_activate_action_link' ] );
	}

	public function block_angie_activation_request(): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$action = isset( $_REQUEST['action'] ) ? sanitize_key( wp_unslash( $_REQUEST['action'] ) ) : '';
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$action2 = isset( $_REQUEST['action2'] ) ? sanitize_key( wp_unslash( $_REQUEST['action2'] ) ) : '';

		if ( 'activate' === $action ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Recommended
			$plugin = isset( $_REQUEST['plugin'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['plugin'] ) ) : '';

			if ( self::ANGIE_PLUGIN_FILE === $plugin ) {
				$this->queue_deactivated_notice();
				$this->redirect_to_plugins_page();
				return;
			}
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		if ( ( 'activate-selected' === $action || 'activate-selected' === $action2 ) && isset( $_POST['checked'] ) && is_array( $_POST['checked'] ) ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
			$checked = wp_unslash( $_POST['checked'] );

			if ( in_array( self::ANGIE_PLUGIN_FILE, $checked, true ) ) {
				$this->queue_deactivated_notice();
				$_POST['checked'] = array_values( array_filter(
					$checked,
					fn( $plugin ) => self::ANGIE_PLUGIN_FILE !== $plugin
				) );
			}
		}
	}

	public function block_angie_ajax_activation(): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		$plugin = isset( $_POST['plugin'] ) ? sanitize_text_field( wp_unslash( $_POST['plugin'] ) ) : '';

		if ( self::ANGIE_PLUGIN_FILE !== $plugin ) {
			return;
		}

		$this->queue_deactivated_notice();
		$this->send_ajax_activation_error();
	}

	public function render_deactivated_notice(): void {
		if ( ! current_user_can( 'activate_plugins' ) || ! get_transient( self::DEACTIVATED_NOTICE_TRANSIENT ) ) {
			return;
		}

		delete_transient( self::DEACTIVATED_NOTICE_TRANSIENT );

		printf(
			'<div class="notice notice-info is-dismissible"><p>%s</p></div>',
			esc_html__( 'Elementor deactivated the standalone Angie plugin because Angie AI is now built into Elementor.', 'elementor' )
		);
	}

	public function block_angie_rest_activation( $response, array $handler, \WP_REST_Request $request ) {
		$route = $request->get_route();
		$status = $request->get_param( 'status' );

		if ( ! in_array( $status, [ 'active', 'network-active' ], true ) ) {
			return $response;
		}

		$is_angie_update = self::ANGIE_REST_ROUTE === $route;
		$is_angie_install = '/wp/v2/plugins' === $route && 'angie' === $request->get_param( 'slug' );

		if ( ! $is_angie_update && ! $is_angie_install ) {
			return $response;
		}

		return new \WP_Error(
			'angie_plugin_activation_blocked',
			esc_html__( 'The standalone Angie plugin cannot be activated while Elementor AI is active.', 'elementor' ),
			[ 'status' => 400 ]
		);
	}

	public function prevent_angie_activation_hook( string $plugin ): void {
		if ( self::ANGIE_PLUGIN_FILE !== $plugin ) {
			return;
		}

		remove_all_actions( 'activate_' . self::ANGIE_PLUGIN_FILE );
	}

	public function deactivate_angie_after_activation( string $plugin, bool $network_wide = false ): void {
		if ( self::ANGIE_PLUGIN_FILE !== $plugin ) {
			return;
		}

		$this->deactivate_angie( $network_wide );
	}

	public function deactivate_angie_if_active(): void {
		$this->ensure_plugin_functions_loaded();

		if ( ! function_exists( 'is_plugin_active' ) || ! is_plugin_active( self::ANGIE_PLUGIN_FILE ) ) {
			return;
		}

		$network_wide = function_exists( 'is_plugin_active_for_network' ) && is_plugin_active_for_network( self::ANGIE_PLUGIN_FILE );
		$this->deactivate_angie( $network_wide );
	}

	public function redirect_angie_routes(): void {
		if ( ! is_admin() || wp_doing_ajax() || ( defined( 'WP_CLI' ) && WP_CLI ) || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		if ( ! isset( $_GET['page'] ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$page = sanitize_key( wp_unslash( $_GET['page'] ) );

		if ( ! in_array( $page, self::ANGIE_ADMIN_PAGES, true ) ) {
			return;
		}

		$this->redirect_to_elementor_home();
	}

	public function remove_activate_action_link( array $actions ): array {
		unset( $actions['activate'] );

		return $actions;
	}

	protected function redirect_to_elementor_home(): void {
		wp_safe_redirect( Menu_Config::get_elementor_home_url() );
		exit;
	}

	protected function redirect_to_plugins_page(): void {
		wp_safe_redirect( self_admin_url( 'plugins.php' ) );
		exit;
	}

	protected function send_ajax_activation_error(): void {
		wp_send_json_error( [
			'errorMessage' => esc_html__( 'The standalone Angie plugin cannot be activated while Elementor AI is active.', 'elementor' ),
		] );
	}

	private function deactivate_angie( bool $network_wide = false ): void {
		$this->ensure_plugin_functions_loaded();

		if ( ! function_exists( 'deactivate_plugins' ) ) {
			return;
		}

		deactivate_plugins( self::ANGIE_PLUGIN_FILE, true, $network_wide );
		$this->queue_deactivated_notice();
	}

	private function queue_deactivated_notice(): void {
		set_transient( self::DEACTIVATED_NOTICE_TRANSIENT, true, DAY_IN_SECONDS );
	}

	private function ensure_plugin_functions_loaded(): void {
		if ( ( ! function_exists( 'deactivate_plugins' ) || ! function_exists( 'is_plugin_active' ) ) && file_exists( ABSPATH . 'wp-admin/includes/plugin.php' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}
	}
}
