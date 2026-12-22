<?php

namespace Elementor\Modules\Agents\Components\Discovery\Poppy;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Third-party OAuth issuer-binding guard for Poppy (PAP 1.0 §3.2).
 *
 * Probes the site's root protected-resource metadata and, when an issuer is
 * listed, verifies RFC 8414 authorization-server metadata before allowing
 * poppy.json to advertise auth.disabled.
 */
class Poppy_Issuer_Guard {

	const RESULT_NONE = 'none';

	const RESULT_CONFLICT = 'conflict';

	const RESULT_AUTH_DISABLED = 'auth_disabled';

	const CACHE_TTL = 300;

	const FAIL_OPEN_TTL = 60;

	const TRANSIENT_KEY = 'elementor_agents_poppy_issuer_guard';

	const REQUEST_TIMEOUT = 5;

	const MAX_RESPONSE_BYTES = 102400;

	const HTTP_OK = 200;

	const HTTP_NOT_FOUND = 404;

	const HTTPS_SCHEME = 'https';

	/**
	 * @var callable|null
	 */
	private $http_get;

	/**
	 * @param callable|null $http_get Optional wp_remote_get replacement for tests.
	 */
	public function __construct( ?callable $http_get = null ) {
		$this->http_get = $http_get;
	}

	/**
	 * @return self::RESULT_*
	 */
	public function evaluate( string $domain ): string {
		$cached = get_transient( self::TRANSIENT_KEY );

		if ( is_array( $cached ) && isset( $cached['result'] ) && is_string( $cached['result'] ) ) {
			return $cached['result'];
		}

		$evaluation = $this->probe( $domain );

		set_transient(
			self::TRANSIENT_KEY,
			[
				'result' => $evaluation['result'],
			],
			$evaluation['ttl']
		);

		return $evaluation['result'];
	}

	public function flush_cache(): void {
		delete_transient( self::TRANSIENT_KEY );
	}

	/**
	 * @return array{result: string, ttl: int}
	 */
	private function probe( string $domain ): array {
		$resource = self::HTTPS_SCHEME . '://' . $domain;
		$prm_url  = $resource . '/.well-known/oauth-protected-resource';

		$response = $this->request( $prm_url );

		if ( is_wp_error( $response ) ) {
			return [
				'result' => self::RESULT_NONE,
				'ttl'    => self::FAIL_OPEN_TTL,
			];
		}

		$status = (int) wp_remote_retrieve_response_code( $response );

		if ( self::HTTP_NOT_FOUND === $status ) {
			return $this->ok( self::RESULT_NONE );
		}

		if ( self::HTTP_OK !== $status ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		$prm = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $prm ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		$prm_resource = isset( $prm['resource'] ) ? (string) $prm['resource'] : '';

		if ( $resource !== $prm_resource ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		$servers = $prm['authorization_servers'] ?? null;

		if ( null === $servers || [] === $servers ) {
			return $this->ok( self::RESULT_NONE );
		}

		if ( ! is_array( $servers ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		if ( count( $servers ) > 1 ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		$issuer = isset( $servers[0] ) ? (string) $servers[0] : '';

		if ( ! $this->is_safe_https_issuer( $issuer ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		return $this->ok( $this->verify_issuer_metadata( $issuer, $resource ) );
	}

	/**
	 * @return string One of the RESULT_* constants.
	 */
	private function verify_issuer_metadata( string $issuer, string $expected_resource ): string {
		$metadata_url = $this->build_authorization_server_metadata_url( $issuer );
		$response     = $this->request( $metadata_url );

		if ( is_wp_error( $response ) ) {
			return self::RESULT_CONFLICT;
		}

		if ( self::HTTP_OK !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return self::RESULT_CONFLICT;
		}

		$meta = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $meta ) ) {
			return self::RESULT_CONFLICT;
		}

		if ( ! isset( $meta['issuer'] ) || $issuer !== (string) $meta['issuer'] ) {
			return self::RESULT_CONFLICT;
		}

		$protected_resources = $meta['protected_resources'] ?? null;

		if ( ! is_array( $protected_resources ) || ! in_array( $expected_resource, $protected_resources, true ) ) {
			return self::RESULT_CONFLICT;
		}

		return self::RESULT_AUTH_DISABLED;
	}

	private function build_authorization_server_metadata_url( string $issuer ): string {
		$parts  = wp_parse_url( $issuer );
		$scheme = isset( $parts['scheme'] ) ? (string) $parts['scheme'] : self::HTTPS_SCHEME;
		$host   = isset( $parts['host'] ) ? (string) $parts['host'] : '';
		$port   = isset( $parts['port'] ) ? ':' . (int) $parts['port'] : '';
		$path   = isset( $parts['path'] ) ? rtrim( (string) $parts['path'], '/' ) : '';

		$base = $scheme . '://' . $host . $port . '/.well-known/oauth-authorization-server';

		if ( '' === $path ) {
			return $base;
		}

		return $base . $path;
	}

	private function is_safe_https_issuer( string $issuer ): bool {
		if ( '' === $issuer || 0 !== strpos( $issuer, self::HTTPS_SCHEME . '://' ) ) {
			return false;
		}

		$issuer_host = wp_parse_url( $issuer, PHP_URL_HOST );
		$site_host   = wp_parse_url( home_url(), PHP_URL_HOST );

		if ( is_string( $issuer_host ) && is_string( $site_host ) && 0 === strcasecmp( $issuer_host, $site_host ) ) {
			return true;
		}

		return (bool) wp_http_validate_url( $issuer );
	}

	/**
	 * @return array|\WP_Error
	 */
	private function request( string $url ) {
		$args = [
			'timeout'             => self::REQUEST_TIMEOUT,
			'redirection'         => 0,
			'limit_response_size' => self::MAX_RESPONSE_BYTES,
			'sslverify'           => apply_filters( 'https_local_ssl_verify', false ),
		];

		if ( null !== $this->http_get ) {
			return ( $this->http_get )( $url, $args );
		}

		return wp_remote_get( $url, $args );
	}

	/**
	 * @param string $result One of the RESULT_* constants.
	 * @return array{result: string, ttl: int}
	 */
	private function ok( string $result ): array {
		return [
			'result' => $result,
			'ttl'    => self::CACHE_TTL,
		];
	}
}
