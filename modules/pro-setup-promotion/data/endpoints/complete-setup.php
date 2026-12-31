<?php

namespace Elementor\Modules\ProSetupPromotion\Data\Endpoints;

use Elementor\Data\V2\Base\Endpoint as Endpoint_Base;
use Elementor\Modules\ProSetupPromotion\Setup_State;
use Elementor\Plugin;
use Elementor\Utils;
use WP_REST_Server;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Complete_Setup extends Endpoint_Base {

	public function get_name(): string {
		return 'complete-setup';
	}

	public function get_format(): string {
		return 'pro-setup-promotion';
	}

	protected function register(): void {
		parent::register();

		$this->register_items_route( WP_REST_Server::CREATABLE );
	}

	private function success_response( string $action, bool $reload = false ): array {
		$config = Setup_State::get_editor_config_after_plugin_change();
		$missing_connect_url = Setup_State::should_reload_editor_after_plugin_change_config( $config );
		$needs_editor_reload = $reload || $missing_connect_url;

		return [
			'data' => array_merge(
				[
					'success' => true,
					'action' => $action,
					'reload' => $needs_editor_reload,
					'proSetupPromotion' => $missing_connect_url ? null : $config,
				],
				$missing_connect_url ? [ 'reloadReason' => 'missing_connect_url' ] : []
			),
		];
	}

	public function create_items( $request ) {
		try {
			$state = Setup_State::resolve();

			if ( Setup_State::STATE_ACTIVATE === $state ) {
				return $this->activate_pro();
			}

			return new \WP_Error(
				'invalid_state',
				__( 'Setup action is not available for the current state.', 'elementor' ),
				[ 'status' => 400 ]
			);
		} catch ( \Throwable $throwable ) {
			Plugin::$instance->logger->get_logger()->error(
				'Pro setup promotion complete-setup failed.',
				[
					'exception' => get_class( $throwable ),
					'message' => $throwable->getMessage(),
				]
			);

			return new \WP_Error(
				'setup_failed',
				__( 'Elementor Pro setup failed. Please try again.', 'elementor' ),
				[ 'status' => 500 ]
			);
		}
	}

	private function activate_pro() {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return new \WP_Error(
				'insufficient_permissions',
				__( 'You do not have permission to activate plugins.', 'elementor' ),
				[ 'status' => 403 ]
			);
		}

		if ( Utils::has_pro() ) {
			return $this->success_response( 'activate' );
		}

		if ( ! Setup_State::is_pro_installed_and_inactive_in_wordpress() ) {
			return new \WP_Error(
				'not_installed',
				__( 'Elementor Pro is not installed.', 'elementor' ),
				[ 'status' => 400 ]
			);
		}

		$result = activate_plugin( Utils::get_elementor_pro_file_path() );

		if ( is_wp_error( $result ) ) {
			return $this->log_and_generic_activation_error( $result );
		}

		return $this->success_response( 'activate' );
	}

	private function log_and_generic_activation_error( \WP_Error $result ): \WP_Error {
		Plugin::$instance->logger->get_logger()->error(
			'Pro setup promotion activation failed.',
			[
				'code' => $result->get_error_code(),
				'message' => $result->get_error_message(),
			]
		);

		return new \WP_Error(
			'activate_failed',
			__( 'We couldn\'t activate Elementor Pro. Please try again.', 'elementor' ),
			[ 'status' => 500 ]
		);
	}
}
