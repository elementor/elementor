<?php

namespace Elementor\Modules\Agents\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Request_Path {

	/**
	 * Extract the relative path from REQUEST_URI, stripping the home URL
	 * prefix for subdirectory installs and decoding percent-encoded characters.
	 *
	 * Accepts both the filtered home_url() path (e.g. WPML language directory
	 * `/de`) and the unfiltered `home` option path so domain-root endpoints
	 * still resolve on multilingual directory setups while real subdirectory
	 * installs remain scoped to their subdirectory.
	 *
	 * @return string Relative path with leading slash, or empty string on failure.
	 */
	public static function get_relative_path(): string {
		$request_uri = esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ?? '' ) );

		$path = wp_parse_url( $request_uri, PHP_URL_PATH );

		if ( ! is_string( $path ) ) {
			return '';
		}

		$path = rawurldecode( $path );

		$filtered_home_path = self::extract_home_path( home_url() );

		if ( '' !== $filtered_home_path && 0 === strpos( $path, $filtered_home_path . '/' ) ) {
			return substr( $path, strlen( $filtered_home_path ) );
		}

		$unfiltered_home_path = self::extract_home_path( (string) get_option( 'home' ) );

		if ( '' === $unfiltered_home_path ) {
			return $path;
		}

		if ( $unfiltered_home_path === $filtered_home_path ) {
			return '';
		}

		if ( 0 === strpos( $path, $unfiltered_home_path . '/' ) ) {
			return substr( $path, strlen( $unfiltered_home_path ) );
		}

		return '';
	}

	private static function extract_home_path( string $url ): string {
		$home_path = wp_parse_url( $url, PHP_URL_PATH );

		if ( ! is_string( $home_path ) || '' === $home_path || '/' === $home_path ) {
			return '';
		}

		return rawurldecode( untrailingslashit( $home_path ) );
	}

	/**
	 * Check whether the current request URI matches a given filename.
	 * Handles subdirectory WordPress installs transparently.
	 *
	 * @param string $filename e.g. 'llms.txt' or 'llms-full.txt'
	 */
	public static function matches( string $filename ): bool {
		$path = self::get_relative_path();

		if ( '' === $path ) {
			return false;
		}

		$path = untrailingslashit( $path );

		$trimmed_path = ltrim( $path, '/' );

		return '/' . $filename === $path || $trimmed_path === $filename;
	}
}
