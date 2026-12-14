<?php

namespace Elementor\Modules\Agents\Classes;

use Elementor\Core\Utils\Api\Error_Builder;
use Elementor\Core\Utils\Api\Response_Builder;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Score_History_Rest_Api {

	const API_NAMESPACE = 'elementor/v1';

	const ROUTE = '/agents-ready/score-history';

	const DISABLED_ERROR_CODE = 'agents_score_history_disabled';

	private Score_History_Service $service;

	public function __construct( ?Score_History_Service $service = null ) {
		$this->service = $service ?? new Score_History_Service();
	}

	public function register_hooks(): void {
		add_action( 'rest_api_init', [ $this, 'register_routes' ] );
		$this->service->register_hooks();
	}

	public function register_routes(): void {
		register_rest_route( self::API_NAMESPACE, self::ROUTE, [
			'methods' => \WP_REST_Server::READABLE,
			'callback' => [ $this, 'get_score_history' ],
			'permission_callback' => fn() => current_user_can( 'manage_options' ),
			'args' => [
				'range' => [
					'required' => true,
					'type' => 'string',
					'enum' => Score_History_Service::VALID_RANGES,
				],
				'from' => [
					'required' => false,
					'type' => 'string',
				],
				'to' => [
					'required' => false,
					'type' => 'string',
				],
			],
		] );
	}

	/**
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function get_score_history( \WP_REST_Request $request ) {
		if ( ! self::is_enabled() ) {
			return Error_Builder::make( self::DISABLED_ERROR_CODE, 404 )
				->set_message( __( 'Score history is not enabled.', 'elementor' ) )
				->build();
		}

		$result = $this->service->get_score_history(
			(string) $request->get_param( 'range' ),
			$request->get_param( 'from' ),
			$request->get_param( 'to' )
		);

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		return Response_Builder::make( $result )->build();
	}

	public static function is_enabled(): bool {
		/**
		 * Filters whether the Agent Ready score-history Progress card is enabled.
		 * Defaults to false until the worker history endpoints are ready.
		 *
		 * @param bool $enabled Whether score history is enabled.
		 */
		return (bool) apply_filters( 'elementor/agents/scanner/score_history_enabled', false );
	}
}
