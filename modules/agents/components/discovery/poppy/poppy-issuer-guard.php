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
 *
 * Uses stale-while-revalidate: a long-lived state transient holds the last
 * known result, while a separate short-lived lock transient prevents nested
 * and concurrent probes from overwriting that state with an in-progress flag.
 */
class Poppy_Issuer_Guard {

	const RESULT_NONE = 'none';

	const RESULT_CONFLICT = 'conflict';

	const RESULT_AUTH_DISABLED = 'auth_disabled';

	const RESULT_UNEXPECTED_RESPONSE = 'unexpected_response';

	const CACHE_TTL = 300;

	const ERROR_TTL = 60;

	const LOCK_TTL = 15;

	const TRANSIENT_KEY = 'elementor_agents_poppy_issuer_guard';

	const LOCK_TRANSIENT_KEY = 'elementor_agents_poppy_issuer_guard_lock';

	const STATE_TTL = DAY_IN_SECONDS;

	const REQUEST_TIMEOUT = 5;

	const MAX_RESPONSE_BYTES = 102400;

	const HTTP_OK = 200;

	const HTTP_NOT_FOUND = 404;

	const HTTP_SERVER_ERROR_FLOOR = 500;

	const HTTPS_SCHEME = 'https';

	const DEFAULT_HTTPS_PORT = 443;

	const JSON_CONTENT_TYPE = 'application/json';

	/**
	 * In-process re-entrancy guard keyed by domain.
	 *
	 * @var array<string, true>
	 */
	private static $evaluating = [];

	/**
	 * @var callable|null
	 */
	private $http_get;

	/**
	 * @param callable|null $http_get Optional HTTP client for tests.
	 *                                Signature: function( string $url, array $args, bool $is_local )
	 */
	public function __construct( ?callable $http_get = null ) {
		$this->http_get = $http_get;
	}

	/**
	 * @return string One of the RESULT_* constants.
	 */
	public function evaluate( string $domain ): string {
		$state = $this->get_state_for_domain( $domain );

		if ( null !== $state && ! $this->is_soft_expired( $state ) ) {
			return $state['result'];
		}

		if ( $this->is_locked_for_domain( $domain ) ) {
			return null !== $state ? $state['result'] : self::RESULT_CONFLICT;
		}

		self::$evaluating[ $domain ] = true;

		set_transient(
			self::LOCK_TRANSIENT_KEY,
			[ 'domain' => $domain ],
			self::LOCK_TTL
		);

		$prior = $state;

		try {
			$state = $this->get_state_for_domain( $domain );

			if ( null !== $state && ! $this->is_soft_expired( $state ) ) {
				return $state['result'];
			}

			$prior      = $state ?? $prior;
			$evaluation = $this->probe( $domain, $prior );

			$this->store_state( $domain, $evaluation['result'], $evaluation['ttl'] );

			return $evaluation['result'];
		} catch ( \Throwable $e ) {
			if ( null !== $prior ) {
				$this->store_state( $domain, $prior['result'], self::ERROR_TTL );

				return $prior['result'];
			}

			return self::RESULT_CONFLICT;
		} finally {
			unset( self::$evaluating[ $domain ] );
			delete_transient( self::LOCK_TRANSIENT_KEY );
		}
	}

	public function is_probe_in_progress(): bool {
		if ( ! empty( self::$evaluating ) ) {
			return true;
		}

		return false !== get_transient( self::LOCK_TRANSIENT_KEY );
	}

	public function flush_cache(): void {
		$cached = get_transient( self::TRANSIENT_KEY );

		if (
			! is_array( $cached )
			|| ! isset( $cached['result'], $cached['domain'] )
			|| ! is_string( $cached['result'] )
			|| ! is_string( $cached['domain'] )
		) {
			return;
		}

		set_transient(
			self::TRANSIENT_KEY,
			[
				'result'     => $cached['result'],
				'domain'     => $cached['domain'],
				'expires_at' => 0,
			],
			self::STATE_TTL
		);
	}

	/**
	 * @param string                                                       $domain Domain being probed.
	 * @param array{result: string, domain: string, expires_at?: int}|null $prior  Last-known state for SWR.
	 * @return array{result: string, ttl: int}
	 */
	private function probe( string $domain, ?array $prior ): array {
		$expected_resource = self::HTTPS_SCHEME . '://' . $domain;
		$prm_url           = $expected_resource . '/.well-known/oauth-protected-resource';

		$response = $this->request( $prm_url, true );

		if ( is_wp_error( $response ) ) {
			return $this->transient_error_result( $prior, self::RESULT_NONE );
		}

		$status = (int) wp_remote_retrieve_response_code( $response );

		if ( self::HTTP_NOT_FOUND === $status ) {
			return $this->ok( self::RESULT_NONE );
		}

		if ( $status >= self::HTTP_SERVER_ERROR_FLOOR ) {
			return $this->transient_error_result( $prior, self::RESULT_UNEXPECTED_RESPONSE );
		}

		if ( self::HTTP_OK !== $status ) {
			return $this->ok( self::RESULT_UNEXPECTED_RESPONSE );
		}

		if ( ! $this->has_json_content_type( $response ) ) {
			return $this->ok( self::RESULT_UNEXPECTED_RESPONSE );
		}

		$prm = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $prm ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		if ( ! isset( $prm['resource'] ) || ! is_string( $prm['resource'] ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		if ( $expected_resource !== $prm['resource'] ) {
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

		if ( ! isset( $servers[0] ) || ! is_string( $servers[0] ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		$issuer = $servers[0];

		if ( ! $this->is_safe_https_issuer( $issuer ) ) {
			return $this->ok( self::RESULT_CONFLICT );
		}

		return $this->ok( $this->verify_issuer_metadata( $issuer, $expected_resource ) );
	}

	/**
	 * @param array{result: string, domain: string, expires_at?: int}|null $prior
	 * @return array{result: string, ttl: int}
	 */
	private function transient_error_result( ?array $prior, string $cold_start_result ): array {
		if ( null !== $prior ) {
			return [
				'result' => $prior['result'],
				'ttl'    => self::ERROR_TTL,
			];
		}

		return [
			'result' => $cold_start_result,
			'ttl'    => self::ERROR_TTL,
		];
	}

	/**
	 * @return string One of the RESULT_* constants.
	 */
	private function verify_issuer_metadata( string $issuer, string $expected_resource ): string {
		$metadata_url = $this->build_authorization_server_metadata_url( $issuer );
		$is_local     = $this->is_same_host_url( $metadata_url );
		$response     = $this->request( $metadata_url, $is_local );

		if ( is_wp_error( $response ) ) {
			return self::RESULT_CONFLICT;
		}

		if ( self::HTTP_OK !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return self::RESULT_CONFLICT;
		}

		if ( ! $this->has_json_content_type( $response ) ) {
			return self::RESULT_UNEXPECTED_RESPONSE;
		}

		$meta = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $meta ) ) {
			return self::RESULT_CONFLICT;
		}

		if ( ! isset( $meta['issuer'] ) || ! is_string( $meta['issuer'] ) || $issuer !== $meta['issuer'] ) {
			return self::RESULT_CONFLICT;
		}

		$protected_resources = $meta['protected_resources'] ?? null;

		if ( ! is_array( $protected_resources ) || ! $this->protected_resources_include( $protected_resources, $expected_resource ) ) {
			return self::RESULT_CONFLICT;
		}

		return self::RESULT_AUTH_DISABLED;
	}

	/**
	 * @param array|\WP_Error $response
	 */
	private function has_json_content_type( $response ): bool {
		$header = wp_remote_retrieve_header( $response, 'content-type' );

		if ( is_array( $header ) ) {
			$header = $header[0] ?? '';
		}

		if ( ! is_string( $header ) || '' === $header ) {
			return false;
		}

		$media_type = strtolower( trim( (string) strtok( $header, ';' ) ) );

		return self::JSON_CONTENT_TYPE === $media_type;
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
		$parts = wp_parse_url( $issuer );

		if ( ! is_array( $parts ) ) {
			return false;
		}

		if ( self::HTTPS_SCHEME !== ( $parts['scheme'] ?? '' ) ) {
			return false;
		}

		if ( empty( $parts['host'] ) || ! is_string( $parts['host'] ) ) {
			return false;
		}

		if ( isset( $parts['query'] ) || isset( $parts['fragment'] ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
			return false;
		}

		if ( $this->is_same_host_url( $issuer ) ) {
			return true;
		}

		return (bool) wp_http_validate_url( $issuer );
	}

	/**
	 * @param array<int, mixed> $protected_resources
	 */
	private function protected_resources_include( array $protected_resources, string $expected_resource ): bool {
		$normalized_expected = $this->normalize_resource_uri( $expected_resource );

		if ( null === $normalized_expected ) {
			return false;
		}

		foreach ( $protected_resources as $entry ) {
			if ( ! is_string( $entry ) ) {
				continue;
			}

			$normalized_entry = $this->normalize_resource_uri( $entry );

			if ( null !== $normalized_entry && $normalized_expected === $normalized_entry ) {
				return true;
			}
		}

		return false;
	}

	private function normalize_resource_uri( string $uri ): ?string {
		$parts = wp_parse_url( $uri );

		if ( ! is_array( $parts ) ) {
			return null;
		}

		$scheme = strtolower( (string) ( $parts['scheme'] ?? '' ) );
		$host   = strtolower( (string) ( $parts['host'] ?? '' ) );

		if ( self::HTTPS_SCHEME !== $scheme || '' === $host ) {
			return null;
		}

		if ( isset( $parts['query'] ) || isset( $parts['fragment'] ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
			return null;
		}

		$path = $parts['path'] ?? '';

		if ( '' !== $path ) {
			return null;
		}

		$port = isset( $parts['port'] ) ? ':' . (int) $parts['port'] : '';

		return $scheme . '://' . $host . $port;
	}

	private function is_same_host_url( string $url ): bool {
		$parts = wp_parse_url( $url );
		$home  = wp_parse_url( home_url() );

		if ( ! is_array( $parts ) || ! is_array( $home ) || empty( $parts['host'] ) || empty( $home['host'] ) ) {
			return false;
		}

		if ( 0 !== strcasecmp( (string) $parts['host'], (string) $home['host'] ) ) {
			return false;
		}

		$url_port  = isset( $parts['port'] ) ? (int) $parts['port'] : self::DEFAULT_HTTPS_PORT;
		$home_port = isset( $home['port'] ) ? (int) $home['port'] : self::DEFAULT_HTTPS_PORT;

		return $url_port === $home_port;
	}

	/**
	 * @return array|\WP_Error
	 */
	private function request( string $url, bool $is_local ) {
		$args = [
			'timeout'             => self::REQUEST_TIMEOUT,
			'redirection'         => 0,
			'limit_response_size' => self::MAX_RESPONSE_BYTES,
			'sslverify'           => $is_local
				? apply_filters( 'https_local_ssl_verify', false )
				: apply_filters( 'https_ssl_verify', true ),
		];

		if ( null !== $this->http_get ) {
			return ( $this->http_get )( $url, $args, $is_local );
		}

		return $is_local ? wp_remote_get( $url, $args ) : wp_safe_remote_get( $url, $args );
	}

	/**
	 * @return array{result: string, domain: string, expires_at: int}|null
	 */
	private function get_state_for_domain( string $domain ): ?array {
		$cached = get_transient( self::TRANSIENT_KEY );

		if (
			! is_array( $cached )
			|| ! isset( $cached['result'], $cached['domain'] )
			|| ! is_string( $cached['result'] )
			|| $cached['domain'] !== $domain
		) {
			return null;
		}

		return $cached;
	}

	/**
	 * @param array{result: string, domain: string, expires_at?: int} $state
	 */
	private function is_soft_expired( array $state ): bool {
		if ( ! isset( $state['expires_at'] ) ) {
			return true;
		}

		return time() >= (int) $state['expires_at'];
	}

	private function is_locked_for_domain( string $domain ): bool {
		if ( isset( self::$evaluating[ $domain ] ) ) {
			return true;
		}

		$lock = get_transient( self::LOCK_TRANSIENT_KEY );

		return is_array( $lock ) && ( $lock['domain'] ?? null ) === $domain;
	}

	private function store_state( string $domain, string $result, int $soft_ttl ): void {
		set_transient(
			self::TRANSIENT_KEY,
			[
				'result'     => $result,
				'domain'     => $domain,
				'expires_at' => time() + $soft_ttl,
			],
			self::STATE_TTL
		);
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
