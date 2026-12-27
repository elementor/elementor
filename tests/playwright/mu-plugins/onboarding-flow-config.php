<?php
/**
 * Plugin Name: Onboarding flow config for testing
 * Description: Pins the onboarding flow config for e2e so specs never read the real Editor Assets CDN. Without a cookie the flow is the Existing default; with the `e2e_onboarding_flow` cookie it is exactly what the cookie sets. The config is forced through the same filters core uses, so specs actually exercise the server-side gate.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const E2E_ONBOARDING_FLOW_COOKIE = 'e2e_onboarding_flow';

const E2E_ONBOARDING_KNOWN_VARIANTS = [ 'existing', 'choice_after_theme', 'choice_after_connect' ];

/**
 * Decode and validate the cookie. Known keys only, allowed values only.
 * An invalid or missing cookie yields null (callers fall back to the Existing default),
 * never a partial or trusted-as-is config.
 *
 * @return array|null
 */
function e2e_onboarding_flow_cookie() {
	if ( empty( $_COOKIE[ E2E_ONBOARDING_FLOW_COOKIE ] ) ) {
		return null;
	}

	// The spec encodes the JSON as base64url (`-`/`_`, no padding): those chars survive the cookie round-trip and
	// PHP's automatic urldecode of $_COOKIE untouched, unlike standard base64's `+` (which would become a space).
	$normalized = strtr( (string) $_COOKIE[ E2E_ONBOARDING_FLOW_COOKIE ], '-_', '+/' );
	$raw = base64_decode( $normalized, true );

	if ( false === $raw ) {
		return null;
	}

	$decoded = json_decode( $raw, true );

	if ( ! is_array( $decoded ) ) {
		return null;
	}

	$allowed_keys = [ 'variant', 'showWebsiteTemplates', 'showAgentReady', 'isMcpAvailable' ];

	if ( array_diff( array_keys( $decoded ), $allowed_keys ) ) {
		return null;
	}

	if ( ! isset( $decoded['variant'] ) || ! in_array( $decoded['variant'], E2E_ONBOARDING_KNOWN_VARIANTS, true ) ) {
		return null;
	}

	foreach ( [ 'showWebsiteTemplates', 'showAgentReady', 'isMcpAvailable' ] as $bool_key ) {
		if ( ! isset( $decoded[ $bool_key ] ) || ! is_bool( $decoded[ $bool_key ] ) ) {
			return null;
		}
	}

	return $decoded;
}

// Replace the CDN assets array. Do not merge: a merge would let through any key the cookie did not set.
add_filter( 'elementor/onboarding/flow_assets', function () {
	$cookie = e2e_onboarding_flow_cookie();

	if ( null === $cookie ) {
		// No (valid) cookie: pin the Existing default, whatever the real CDN holds.
		return [
			'is_active' => false,
			'onboardingFlowVariant' => 'existing',
			'showWebsiteTemplates' => true,
			'showAgentReady' => false,
		];
	}

	// The gate reads the variant from `onboardingFlowVariant`, so a passing spec proves the gate is open.
	return [
		'is_active' => true,
		'onboardingFlowVariant' => $cookie['variant'],
		'showWebsiteTemplates' => $cookie['showWebsiteTemplates'],
		'showAgentReady' => $cookie['showAgentReady'],
	];
}, 99 );

// isMcpAvailable is computed from the MCP module and the user's rights, an external dependency like the CDN.
// Fix it here (default true, otherwise from the cookie) so specs don't depend on the environment.
add_filter( 'elementor/onboarding/flow_config', function ( $config ) {
	if ( ! is_array( $config ) ) {
		return $config;
	}

	$cookie = e2e_onboarding_flow_cookie();
	$config['isMcpAvailable'] = null === $cookie ? true : $cookie['isMcpAvailable'];

	return $config;
}, 99 );
