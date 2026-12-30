<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Issuer_Guard;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Poppy_Issuer_Guard extends Elementor_Test_Base {

	const DOMAIN = 'example.org';

	const RESOURCE = 'https://example.org';

	const PRM_URL = 'https://example.org/.well-known/oauth-protected-resource';

	const ISSUER = 'https://example.org/auth';

	const ISSUER_METADATA_URL = 'https://example.org/.well-known/oauth-authorization-server/auth';

	const PATH_ISSUER = 'https://example.org/tenants/acme';

	const PATH_ISSUER_METADATA_URL = 'https://example.org/.well-known/oauth-authorization-server/tenants/acme';

	private array $http_map = [];

	private array $requested_urls = [];

	private array $request_flags = [];

	public function setUp(): void {
		parent::setUp();

		$this->http_map       = [];
		$this->requested_urls = [];
		$this->request_flags  = [];

		update_option( 'home', self::RESOURCE );
		update_option( 'siteurl', self::RESOURCE );

		delete_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		delete_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY );
	}

	public function tearDown(): void {
		delete_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		delete_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY );
		$this->http_map       = [];
		$this->requested_urls = [];
		$this->request_flags  = [];

		parent::tearDown();
	}

	public function test_evaluate__fail_open_on_transport_error_with_short_ttl() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = new \WP_Error( 'http_request_failed', 'Connection refused' );
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $result );

		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $cached['result'] );
		$this->assertSame( self::DOMAIN, $cached['domain'] );
		$this->assertLessThanOrEqual( time() + Poppy_Issuer_Guard::ERROR_TTL + 1, $cached['expires_at'] );

		$timeout = $this->get_transient_timeout( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertGreaterThan( Poppy_Issuer_Guard::CACHE_TTL, $timeout );
	}

	public function test_evaluate__none_on_http_404() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( 404, '' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__unexpected_response_on_cold_start_5xx() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( 500, '{}' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_UNEXPECTED_RESPONSE, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_on_invalid_prm_json() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( 200, 'not-json' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__unexpected_response_on_non_json_content_type() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( 200, '<html>soft 404</html>', 'text/html' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_UNEXPECTED_RESPONSE, $guard->evaluate( self::DOMAIN ) );
	}

	/**
	 * @dataProvider unexpected_prm_status_provider
	 */
	public function test_evaluate__unexpected_response_on_blocking_prm_statuses( int $status ) {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( $status, '' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_UNEXPECTED_RESPONSE, $guard->evaluate( self::DOMAIN ) );
	}

	public function unexpected_prm_status_provider(): array {
		return [
			'forbidden' => [ 403 ],
			'gone'      => [ 410 ],
			'unauthorized' => [ 401 ],
			'redirect'  => [ 301 ],
		];
	}

	public function test_evaluate__lock_with_warm_state_returns_last_known_without_http() {
		// Arrange
		set_transient(
			Poppy_Issuer_Guard::TRANSIENT_KEY,
			[
				'result'     => Poppy_Issuer_Guard::RESULT_AUTH_DISABLED,
				'domain'     => self::DOMAIN,
				'expires_at' => time() - 1,
			],
			DAY_IN_SECONDS
		);
		set_transient(
			Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY,
			[ 'domain' => self::DOMAIN ],
			Poppy_Issuer_Guard::LOCK_TTL
		);
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $result );
		$this->assertSame( [], $this->requested_urls );
	}

	public function test_evaluate__lock_on_cold_start_returns_conflict_without_http() {
		// Arrange
		set_transient(
			Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY,
			[ 'domain' => self::DOMAIN ],
			Poppy_Issuer_Guard::LOCK_TTL
		);
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $result );
		$this->assertSame( [], $this->requested_urls );
	}

	public function test_evaluate__preserves_warm_state_on_5xx_under_swr() {
		// Arrange
		set_transient(
			Poppy_Issuer_Guard::TRANSIENT_KEY,
			[
				'result'     => Poppy_Issuer_Guard::RESULT_NONE,
				'domain'     => self::DOMAIN,
				'expires_at' => time() - 1,
			],
			DAY_IN_SECONDS
		);
		$this->http_map[ self::PRM_URL ] = $this->http_response( 503, 'unavailable' );
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $result );
		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $cached['result'] );
		$this->assertLessThanOrEqual( time() + Poppy_Issuer_Guard::ERROR_TTL + 1, $cached['expires_at'] );
	}

	public function test_evaluate__preserves_warm_state_on_wp_error_under_swr() {
		// Arrange
		set_transient(
			Poppy_Issuer_Guard::TRANSIENT_KEY,
			[
				'result'     => Poppy_Issuer_Guard::RESULT_AUTH_DISABLED,
				'domain'     => self::DOMAIN,
				'expires_at' => time() - 1,
			],
			DAY_IN_SECONDS
		);
		$this->http_map[ self::PRM_URL ] = new \WP_Error( 'http_request_failed', 'timeout' );
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $result );
		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $cached['result'] );
		$this->assertLessThanOrEqual( time() + Poppy_Issuer_Guard::ERROR_TTL + 1, $cached['expires_at'] );
	}

	public function test_is_probe_in_progress__true_when_lock_transient_is_set() {
		// Arrange
		set_transient(
			Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY,
			[ 'domain' => self::DOMAIN ],
			Poppy_Issuer_Guard::LOCK_TTL
		);
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertTrue( $guard->is_probe_in_progress() );
	}

	public function test_evaluate__conflict_when_resource_is_not_a_string() {
		// Arrange
		$this->stub_prm( [
			'resource'              => [ self::RESOURCE ],
			'authorization_servers' => [ self::ISSUER ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_resource_mismatches_domain() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE . '/wp-json/mcp',
			'authorization_servers' => [ self::ISSUER ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__none_when_authorization_servers_absent() {
		// Arrange
		$this->stub_prm( [ 'resource' => self::RESOURCE ] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__none_when_authorization_servers_empty() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_more_than_one_authorization_server() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER, 'https://other.example.org' ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_is_not_https() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ 'http://example.org/auth' ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_has_query_or_fragment() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ 'https://example.org/auth?x=1' ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_port_does_not_match_home() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ 'https://example.org:8443/auth' ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_fails_ssrf_validation() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ 'https://127.0.0.1' ],
		] );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__allows_same_host_issuer_without_ssrf_rejection() {
		// Arrange
		$issuer = self::RESOURCE;
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ $issuer ],
		] );
		$this->http_map[ self::RESOURCE . '/.well-known/oauth-authorization-server' ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => $issuer,
			'protected_resources' => [ self::RESOURCE ],
		] ) );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__auth_disabled_when_rfc8414_metadata_binds_the_domain() {
		// Arrange
		$this->stub_valid_issuer_chain();
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__accepts_protected_resources_with_mixed_case_host() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::ISSUER,
			'protected_resources' => [ 'https://Example.ORG' ],
		] ) );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__rejects_protected_resources_with_a_path_or_trailing_slash() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::ISSUER,
			'protected_resources' => [ self::RESOURCE . '/' ],
		] ) );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__inserts_well_known_before_path_bearing_issuer() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::PATH_ISSUER ],
		] );
		$this->http_map[ self::PATH_ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::PATH_ISSUER,
			'protected_resources' => [ self::RESOURCE ],
		] ) );
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $result );
		$this->assertContains( self::PATH_ISSUER_METADATA_URL, $this->requested_urls );
	}

	public function test_evaluate__uses_local_transport_for_prm_and_same_host_metadata() {
		// Arrange
		$this->stub_valid_issuer_chain();
		$guard = $this->create_guard();

		// Act
		$guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertTrue( $this->request_flags[ self::PRM_URL ] );
		$this->assertTrue( $this->request_flags[ self::ISSUER_METADATA_URL ] );
		$this->assertFalse( $this->request_flags[ self::PRM_URL . ':sslverify' ] );
		$this->assertFalse( $this->request_flags[ self::ISSUER_METADATA_URL . ':sslverify' ] );
	}

	public function test_evaluate__uses_external_transport_when_issuer_port_differs_from_home() {
		// Arrange
		$issuer       = 'https://example.org:8080';
		$metadata_url = 'https://example.org:8080/.well-known/oauth-authorization-server';
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ $issuer ],
		] );
		$this->http_map[ $metadata_url ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => $issuer,
			'protected_resources' => [ self::RESOURCE ],
		] ) );
		$guard = $this->create_guard();

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertArrayHasKey( $metadata_url, $this->request_flags );
		$this->assertFalse( $this->request_flags[ $metadata_url ] );
		$this->assertTrue( $this->request_flags[ $metadata_url . ':sslverify' ] );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $result );
	}

	public function test_evaluate__conflict_when_issuer_metadata_request_fails() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = new \WP_Error( 'http_request_failed', 'timeout' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_metadata_status_is_not_200() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 404, '{}' );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_issuer_claim_mismatches() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::ISSUER . '/',
			'protected_resources' => [ self::RESOURCE ],
		] ) );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__conflict_when_protected_resources_omit_the_domain() {
		// Arrange
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::ISSUER,
			'protected_resources' => [ self::RESOURCE . '/mcp' ],
		] ) );
		$guard = $this->create_guard();

		// Act & Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );
	}

	public function test_evaluate__uses_cached_result_without_a_second_http_round_trip() {
		// Arrange
		$this->stub_valid_issuer_chain();
		$guard = $this->create_guard();
		$guard->evaluate( self::DOMAIN );
		$requests_after_first = count( $this->requested_urls );

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED, $result );
		$this->assertSame( $requests_after_first, count( $this->requested_urls ) );
	}

	public function test_evaluate__ignores_cache_when_the_domain_differs() {
		// Arrange
		$this->stub_valid_issuer_chain();
		$guard = $this->create_guard();
		$guard->evaluate( self::DOMAIN );

		$this->http_map = [
			'https://other.example/.well-known/oauth-protected-resource' => $this->http_response( 404, '' ),
		];
		$this->requested_urls = [];

		// Act
		$result = $guard->evaluate( 'other.example' );

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $result );
		$this->assertNotEmpty( $this->requested_urls );
	}

	public function test_flush_cache__soft_expires_state_so_the_next_evaluate_probes_again() {
		// Arrange
		$this->stub_valid_issuer_chain();
		$guard = $this->create_guard();
		$guard->evaluate( self::DOMAIN );
		$before = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertIsArray( $before );
		$this->assertGreaterThan( 0, $before['expires_at'] );

		// Act
		$guard->flush_cache();

		// Assert
		$after = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertIsArray( $after );
		$this->assertSame( $before['result'], $after['result'] );
		$this->assertSame( $before['domain'], $after['domain'] );
		$this->assertSame( 0, $after['expires_at'] );

		$this->requested_urls = [];
		$guard->evaluate( self::DOMAIN );
		$this->assertNotEmpty( $this->requested_urls );
	}

	public function test_flush_cache__preserves_conflict_when_the_next_probe_is_a_transport_error() {
		// Arrange
		$this->http_map[ self::PRM_URL ] = $this->http_response( 200, wp_json_encode( [
			'resource'              => self::RESOURCE . '/wp-json/mcp',
			'authorization_servers' => [ self::RESOURCE ],
		] ) );
		$guard = $this->create_guard();
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $guard->evaluate( self::DOMAIN ) );

		set_transient(
			Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY,
			[ 'domain' => self::DOMAIN ],
			Poppy_Issuer_Guard::LOCK_TTL
		);

		// Act
		$guard->flush_cache();

		// Assert — soft-expire leaves the lock alone
		$this->assertNotFalse( get_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY ) );

		delete_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY );
		$this->http_map[ self::PRM_URL ] = new \WP_Error( 'http_request_failed', 'Connection refused' );
		$this->requested_urls = [];

		$result = $guard->evaluate( self::DOMAIN );

		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $result );
		$this->assertNotEmpty( $this->requested_urls );
		$this->assertContains( self::PRM_URL, $this->requested_urls );
	}

	public function test_flush_cache__does_nothing_when_no_valid_cached_state_exists() {
		// Arrange
		set_transient( Poppy_Issuer_Guard::TRANSIENT_KEY, [ 'result' => Poppy_Issuer_Guard::RESULT_NONE ], MINUTE_IN_SECONDS );
		$guard = $this->create_guard();

		// Act
		$guard->flush_cache();

		// Assert — incomplete state is left untouched
		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertIsArray( $cached );
		$this->assertArrayNotHasKey( 'expires_at', $cached );
	}

	public function test_evaluate__nested_reentrancy_returns_conflict_without_extra_http() {
		// Arrange
		$nested_result = null;
		$request_count = 0;
		$guard         = null;
		$http_response = $this->http_response( 404, '' );

		$guard = new Poppy_Issuer_Guard( function () use ( &$guard, &$nested_result, &$request_count, $http_response ) {
			$request_count++;
			$nested_result = $guard->evaluate( self::DOMAIN );

			return $http_response;
		} );

		// Act
		$result = $guard->evaluate( self::DOMAIN );

		// Assert
		$this->assertSame( 1, $request_count );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_CONFLICT, $nested_result );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $result );

		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		$this->assertIsArray( $cached );
		$this->assertSame( Poppy_Issuer_Guard::RESULT_NONE, $cached['result'] );
		$this->assertSame( self::DOMAIN, $cached['domain'] );
	}

	private function create_guard(): Poppy_Issuer_Guard {
		return new Poppy_Issuer_Guard( function ( string $url, array $args, bool $is_local ) {
			$this->requested_urls[] = $url;
			$this->request_flags[ $url ] = $is_local;
			$this->request_flags[ $url . ':sslverify' ] = (bool) $args['sslverify'];

			$this->assertSame( Poppy_Issuer_Guard::REQUEST_TIMEOUT, $args['timeout'] );
			$this->assertSame( 0, $args['redirection'] );
			$this->assertSame( Poppy_Issuer_Guard::MAX_RESPONSE_BYTES, $args['limit_response_size'] );

			if ( array_key_exists( $url, $this->http_map ) ) {
				return $this->http_map[ $url ];
			}

			return new \WP_Error( 'http_request_failed', 'Unexpected URL: ' . $url );
		} );
	}

	private function stub_prm( array $body ): void {
		$this->http_map[ self::PRM_URL ] = $this->http_response( 200, wp_json_encode( $body ) );
	}

	private function stub_valid_issuer_chain(): void {
		$this->stub_prm( [
			'resource'              => self::RESOURCE,
			'authorization_servers' => [ self::ISSUER ],
		] );
		$this->http_map[ self::ISSUER_METADATA_URL ] = $this->http_response( 200, wp_json_encode( [
			'issuer'              => self::ISSUER,
			'protected_resources' => [ self::RESOURCE ],
		] ) );
	}

	private function http_response( int $status, string $body, string $content_type = 'application/json' ): array {
		return [
			'headers'  => [
				'content-type' => $content_type,
			],
			'body'     => $body,
			'response' => [
				'code'    => $status,
				'message' => 'OK',
			],
			'cookies'  => [],
			'filename' => null,
		];
	}

	private function get_transient_timeout( string $transient ): int {
		global $wpdb;

		$timeout = $wpdb->get_var(
			$wpdb->prepare(
				"SELECT option_value FROM {$wpdb->options} WHERE option_name = %s",
				'_transient_timeout_' . $transient
			)
		);

		return max( 0, (int) $timeout - time() );
	}
}
