<?php

namespace Elementor\Core\Common\Modules\EventsManager;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Forwards onboarding events to GA4 through the Measurement Protocol, server-side.
 *
 * The api_secret is never exposed to the browser - it is attached here, on the server, so the
 * presence of a secret is also the feature's activation switch: with an empty secret this client
 * silently no-ops and nothing leaves the site (see Module::can_send_ga4_events()).
 */
class Ga4_Measurement_Protocol_Client {

	const REQUEST_TIMEOUT = 3;

	/**
	 * @param string $client_id A stable per-device id supplied by the browser.
	 * @param array  $events    GA4 event items ([ 'name' => ..., 'params' => [ ... ] ]).
	 * @param array  $context   Optional 'user_id' and 'ip_override', both owned by the server.
	 */
	public static function send( string $client_id, array $events, array $context = [] ): bool {
		$measurement_id = Module::get_ga4_measurement_id();
		$api_secret = Module::get_ga4_api_secret();

		if ( '' === $measurement_id || '' === $api_secret || '' === $client_id || empty( $events ) ) {
			return false;
		}

		$url = add_query_arg(
			[
				'measurement_id' => rawurlencode( $measurement_id ),
				'api_secret' => rawurlencode( $api_secret ),
			],
			Module::GA4_MP_HOST . Module::GA4_MP_PATH
		);

		$body = [
			'client_id' => $client_id,
			'events' => array_values( $events ),
		];

		if ( ! empty( $context['user_id'] ) ) {
			$body['user_id'] = (string) $context['user_id'];
		}

		if ( ! empty( $context['ip_override'] ) ) {
			$body['ip_override'] = (string) $context['ip_override'];
		}

		$response = wp_safe_remote_post( $url, [
			'timeout' => self::REQUEST_TIMEOUT,
			'blocking' => false,
			'headers' => [ 'content-type' => 'application/json' ],
			'body' => wp_json_encode( $body ),
		] );

		return ! is_wp_error( $response );
	}
}
