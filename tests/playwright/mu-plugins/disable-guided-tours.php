<?php
/**
 * Plugin Name: Disable Elementor guided tours for testing
 * Description: Serves an empty tours index instead of the live editor-assets one, so tour invitations and popovers never overlay the UI under test.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly
}

add_filter( 'pre_http_request', function ( $preempt, $args, $url ) {
	$host = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
	$path = (string) wp_parse_url( $url, PHP_URL_PATH );

	if ( 'assets.elementor.com' !== $host || 0 !== strpos( $path, '/tours/' ) ) {
		return $preempt;
	}

	return [
		'headers' => [ 'content-type' => 'application/json' ],
		'body' => wp_json_encode( [ 'tours' => new stdClass() ] ),
		'response' => [
			'code' => 200,
			'message' => 'OK',
		],
		'cookies' => [],
		'filename' => null,
	];
}, 10, 3 );
