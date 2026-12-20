<?php

namespace Elementor\Core\Common\Modules\EventsManager\RestApi;

use Elementor\Core\Common\Modules\EventsManager\Ga4_Measurement_Protocol_Client;
use Elementor\Core\Common\Modules\EventsManager\Module;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Accepts onboarding GA4 events from the browser and forwards them through the Measurement
 * Protocol on the server, where the api_secret, the connect user id and the user IP are attached.
 *
 * The route shares the elementor/v1/events/ prefix, so the nonce bypass registered by
 * Events_Proxy_REST_API already covers it - required because the browser delivers these with
 * navigator.sendBeacon, which cannot carry an X-WP-Nonce header.
 */
class Ga4_Proxy_REST_API {

	const API_NAMESPACE = 'elementor/v1';
	const API_BASE = 'events';
	const ROUTE = 'ga4';

	const MAX_BODY_BYTES = 64 * KB_IN_BYTES;
	const MAX_CLIENT_ID_LENGTH = 256;
	const MAX_EVENTS = 25;

	/**
	 * Only the two onboarding event names the spec defines may be forwarded. Anything else is
	 * rejected, so a logged-in caller cannot use this route to push arbitrary events into GA4.
	 */
	const ALLOWED_EVENTS = [ 'page_view', 'element_click' ];

	/**
	 * Only the spec's param names are forwarded; unknown keys are dropped. This keeps the route
	 * from being used to smuggle arbitrary custom dimensions into the property.
	 */
	const ALLOWED_PARAMS = [
		'session_id',
		'engagement_time_msec',
		'funnel',
		'type',
		'section',
		'element_name',
		'outcome',
		'step',
		'step_name',
		'page_location',
		'page_url_raw',
		'english_text',
		'level_1',
		'additional_description',
		'flow_variant',
	];

	public function register_hooks() {
		add_action( 'rest_api_init', fn() => $this->register_routes() );
	}

	public static function get_collect_url(): string {
		return rest_url( self::API_NAMESPACE . '/' . self::API_BASE . '/' . self::ROUTE );
	}

	private function register_routes() {
		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE . '/' . self::ROUTE, [
			'methods' => 'POST',
			'callback' => fn( \WP_REST_Request $request ) => $this->collect( $request ),
			'permission_callback' => fn() => current_user_can( 'edit_posts' ),
		] );
	}

	public function collect( \WP_REST_Request $request ): \WP_REST_Response {
		$body = $request->get_body();

		if ( strlen( $body ) > self::MAX_BODY_BYTES ) {
			return new \WP_REST_Response( null, 413 );
		}

		$payload = json_decode( $body, true );

		if ( ! is_array( $payload ) ) {
			return new \WP_REST_Response( null, 400 );
		}

		$client_id = isset( $payload['client_id'] ) ? (string) $payload['client_id'] : '';
		$events = $payload['events'] ?? null;

		if ( '' === $client_id || strlen( $client_id ) > self::MAX_CLIENT_ID_LENGTH || ! is_array( $events ) || empty( $events ) || count( $events ) > self::MAX_EVENTS ) {
			return new \WP_REST_Response( null, 400 );
		}

		$sanitized = $this->sanitize_events( $events );

		if ( null === $sanitized ) {
			return new \WP_REST_Response( null, 400 );
		}

		// Dark gate: without a provisioned api_secret the feature is inert, so accept and drop
		// rather than erroring - the browser should not care whether the secret exists yet.
		if ( ! Module::can_send_ga4_events() ) {
			return new \WP_REST_Response( null, 204 );
		}

		Ga4_Measurement_Protocol_Client::send( $client_id, $sanitized, [
			'user_id' => Module::get_connect_user_id(),
			'ip_override' => $this->get_client_ip(),
		] );

		return new \WP_REST_Response( null, 204 );
	}

	/**
	 * Rejects the whole batch if any event is not one of the allowed onboarding events, and strips
	 * every param that is not in the spec. Returns null on rejection so the caller can answer 400.
	 *
	 * @param array $events
	 * @return array|null
	 */
	private function sanitize_events( array $events ): ?array {
		$sanitized = [];

		foreach ( $events as $event ) {
			if ( ! is_array( $event ) ) {
				return null;
			}

			$name = isset( $event['name'] ) ? (string) $event['name'] : '';

			if ( ! in_array( $name, self::ALLOWED_EVENTS, true ) ) {
				return null;
			}

			$params = ( isset( $event['params'] ) && is_array( $event['params'] ) ) ? $event['params'] : [];
			$allowed_params = array_intersect_key( $params, array_flip( self::ALLOWED_PARAMS ) );
			$scalar_params = [];

			foreach ( $allowed_params as $key => $value ) {
				if ( is_scalar( $value ) ) {
					$scalar_params[ $key ] = $value;
				}
			}

			$sanitized[] = [
				'name' => $name,
				'params' => $scalar_params,
			];
		}

		return $sanitized;
	}

	private function get_client_ip(): string {
		return (string) Utils::get_super_global_value( $_SERVER, 'REMOTE_ADDR' );
	}
}
