<?php
namespace Elementor\Modules\Ai;

use Elementor\Modules\Ai\Connect\Ai;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Angie_Session_Token {

	const REST_NAMESPACE = 'elementor/v1';

	const REST_ROUTE = '/angie/session-token';

	const UPSTREAM_ENDPOINT = 'session/connect-exchange';

	const BAD_GATEWAY_STATUS = 502;

	const UNAUTHORIZED_STATUS = 401;

	const FORBIDDEN_STATUS = 403;

	const PASSTHROUGH_STATUSES = [ 400, 401, 403, 429, 503 ];

	const USER_FIELDS = [ 'id', 'email' ];

	const CREDITS_FIELDS = [ 'used', 'quota', 'plan', 'upgradeUrl', 'topupUrl' ];

	const APP_ID_PATTERN = '/^[a-z0-9-]{1,64}$/';

	public function register_route(): void {
		register_rest_route( self::REST_NAMESPACE, self::REST_ROUTE, [
			'methods'             => 'POST',
			'callback'            => fn( \WP_REST_Request $request ) => $this->handle_request( $request ),
			'permission_callback' => fn() => $this->has_permission(),
			'args'                => [
				'app_id' => [
					'type'              => 'string',
					'required'          => true,
					'sanitize_callback' => 'sanitize_text_field',
					'validate_callback' => fn( $value ) => self::is_valid_app_id( $value ),
				],
			],
		] );
	}

	public function has_permission() {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return false;
		}

		$ai_module = Plugin::$instance->modules_manager->get_modules( 'ai' );

		if ( ! $ai_module instanceof Module || ! $ai_module->is_ai_enabled() ) {
			return new \WP_Error(
				'elementor_angie_ai_disabled',
				esc_html__( 'AI is not enabled.', 'elementor' ),
				[ 'status' => self::FORBIDDEN_STATUS ]
			);
		}

		if ( Module::is_ai_blocked_by_site() ) {
			return new \WP_Error(
				'elementor_angie_ai_blocked_by_site',
				esc_html__( 'AI is blocked for this site.', 'elementor' ),
				[ 'status' => self::FORBIDDEN_STATUS ]
			);
		}

		if ( Module::is_current_user_ai_disabled() ) {
			return new \WP_Error(
				'elementor_angie_ai_user_disabled',
				esc_html__( 'AI is disabled for your user.', 'elementor' ),
				[ 'status' => self::FORBIDDEN_STATUS ]
			);
		}

		return true;
	}

	public static function is_valid_app_id( $value ): bool {
		return is_string( $value ) && 1 === preg_match( self::APP_ID_PATTERN, $value );
	}

	public function handle_request( \WP_REST_Request $request ) {
		$app = $this->get_ai_app();

		if ( ! $app || ! $app->is_connected() ) {
			return new \WP_Error(
				'elementor_angie_not_connected',
				esc_html__( 'Connect your Elementor account to use AI.', 'elementor' ),
				[ 'status' => self::UNAUTHORIZED_STATUS ]
			);
		}

		$response = $app->get_angie_session_token( $request->get_param( 'app_id' ) );

		if ( is_wp_error( $response ) ) {
			return $this->to_rest_error( $response );
		}

		if ( ! $this->is_valid_token_response( $response ) ) {
			return new \WP_Error(
				'elementor_angie_session_token_failed',
				esc_html__( 'Could not get an AI session.', 'elementor' ),
				[ 'status' => self::BAD_GATEWAY_STATUS ]
			);
		}

		return new \WP_REST_Response( $this->build_session_response( $response ), 200 );
	}

	private function build_session_response( array $response ): array {
		$session = [
			'token' => $response['token'],
			'expiresAt' => $response['expiresAt'],
		];

		$user = $this->pick_fields( $response['user'] ?? null, self::USER_FIELDS );
		$credits = $this->pick_fields( $response['credits'] ?? null, self::CREDITS_FIELDS );

		if ( $user ) {
			$session['user'] = $user;
		}

		if ( $credits ) {
			$session['credits'] = $credits;
		}

		return $session;
	}

	private function pick_fields( $data, array $allowed_fields ): array {
		if ( ! is_array( $data ) ) {
			return [];
		}

		return array_intersect_key( $data, array_flip( $allowed_fields ) );
	}

	private function to_rest_error( \WP_Error $error ): \WP_Error {
		$upstream_status = (int) $error->get_error_code();
		$status = in_array( $upstream_status, self::PASSTHROUGH_STATUSES, true ) ? $upstream_status : self::BAD_GATEWAY_STATUS;

		return new \WP_Error(
			'elementor_angie_session_token_failed',
			esc_html__( 'Could not get an Angie session.', 'elementor' ),
			[
				'status' => $status,
				'reason' => sanitize_key( $error->get_error_message() ),
			]
		);
	}

	private function is_valid_token_response( $response ): bool {
		if ( ! is_array( $response ) ) {
			return false;
		}

		$has_session = ! empty( $response['token'] ) && is_string( $response['token'] )
			&& ! empty( $response['expiresAt'] ) && is_string( $response['expiresAt'] );

		if ( $has_session ) {
			return true;
		}

		// A tokenless response is valid only when the quota is exhausted and it carries credits with a CTA.
		if ( ! array_key_exists( 'token', $response ) || null !== $response['token']
			|| ! array_key_exists( 'expiresAt', $response ) || null !== $response['expiresAt']
			|| ! is_array( $response['credits'] ?? null ) ) {
			return false;
		}

		$cta_urls = array_intersect_key( $response['credits'], array_flip( [ 'upgradeUrl', 'topupUrl' ] ) );

		return ! empty( array_filter( $cta_urls, 'is_string' ) );
	}

	private function get_ai_app(): ?Ai {
		$app = Plugin::$instance->common->get_component( 'connect' )->get_app( 'ai' );

		return $app instanceof Ai ? $app : null;
	}
}
