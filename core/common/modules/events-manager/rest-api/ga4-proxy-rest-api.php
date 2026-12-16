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
	const MAX_EVENTS = 25;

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
		// Dark gate: without a provisioned api_secret the feature is inert, so accept and drop
		// rather than erroring - the browser should not care whether the secret exists yet.
		if ( ! Module::can_send_ga4_events() ) {
			return new \WP_REST_Response( null, 204 );
		}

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

		if ( '' === $client_id || ! is_array( $events ) || empty( $events ) || count( $events ) > self::MAX_EVENTS ) {
			return new \WP_REST_Response( null, 400 );
		}

		Ga4_Measurement_Protocol_Client::send( $client_id, $events, [
			'user_id' => Module::get_connect_user_id(),
			'ip_override' => $this->get_client_ip(),
		] );

		return new \WP_REST_Response( null, 204 );
	}

	private function get_client_ip(): string {
		$forwarded = Utils::get_super_global_value( $_SERVER, 'HTTP_X_FORWARDED_FOR' );

		if ( $forwarded ) {
			$parts = explode( ',', $forwarded );

			return trim( $parts[0] );
		}

		return (string) Utils::get_super_global_value( $_SERVER, 'REMOTE_ADDR' );
	}
}
