<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Components\Discovery\Ucp_Discovery;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Catalog;
use Elementor\Modules\Agents\Module;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Ucp_Discovery extends Elementor_Test_Base {

	const ENTRIES_FILTER = 'elementor/agents/ard_catalog/entries';

	const VALID_UCP_BODY = '{"ucp":{"version":"2026-04-08","services":{},"payment_handlers":{}}}';

	private Ucp_Discovery $discovery;

	private int $http_request_count = 0;

	private $http_mock = null;

	private ?string $temp_ucp_file = null;

	private ?string $temp_ucp_dir = null;

	private ?string $last_probed_url = null;

	public function setUp(): void {
		parent::setUp();

		$this->http_request_count = 0;
		$this->http_mock          = null;
		$this->temp_ucp_file      = null;
		$this->temp_ucp_dir       = null;

		$module = \Elementor\Plugin::$instance->modules_manager->get_modules( 'agents' );
		$this->discovery = $module->get_component( 'ucp_discovery' );

		$this->assertInstanceOf( Ucp_Discovery::class, $this->discovery );
		$this->discovery->flush_cache();
		remove_all_filters( 'pre_http_request' );
	}

	public function tearDown(): void {
		$this->discovery->flush_cache();
		remove_all_filters( 'pre_http_request' );
		remove_all_filters( 'home_url' );
		$this->cleanup_temp_ucp_file();

		parent::tearDown();
	}

	public function test_get_id__returns_ucp_discovery() {
		$this->assertSame( 'ucp_discovery', $this->discovery->get_id() );
	}

	public function test_get_layer__returns_discovery() {
		$this->assertSame( 'discovery', $this->discovery->get_layer() );
	}

	public function test_ard_catalog_entries__adds_ucp_entry_when_profile_returns_200() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$home = trailingslashit( home_url() );
		$host = $this->get_host();

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertCount( 1, $entries );
		$entry = $entries[0];
		$this->assertSame( 'urn:air:' . $host . ':ucp:profile', $entry['identifier'] );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $entry['identifier'] ) );
		$this->assertSame( Ucp_Discovery::ARD_DISPLAY_NAME, $entry['displayName'] );
		$this->assertSame( Ucp_Discovery::ARD_ENTRY_TYPE, $entry['type'] );
		$this->assertSame( $home . Ucp_Discovery::PROFILE_PATH, $entry['url'] );
		$this->assertSame( Ucp_Discovery::ARD_DESCRIPTION, $entry['description'] );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_http_404_and_preserves_existing() {
		// Arrange
		$existing = [
			[
				'identifier'  => 'urn:air:example.org:llms-txt:document',
				'displayName' => 'llms.txt',
				'type'        => 'text/plain',
				'url'         => trailingslashit( home_url() ) . 'llms.txt',
			],
		];
		$this->mock_ucp_http_response( 404, 'Not Found' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, $existing, trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( $existing, $entries );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_wp_error() {
		// Arrange
		$this->mock_ucp_http_error( new \WP_Error( 'http_request_failed', 'Connection timeout' ) );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_http_500() {
		// Arrange
		$this->mock_ucp_http_response( 500, 'Internal Server Error' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_http_403() {
		// Arrange
		$this->mock_ucp_http_response( 403, 'Forbidden' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_http_200_with_html() {
		// Arrange
		$this->mock_ucp_http_response( 200, '<html><body>Not JSON</body></html>' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
	}

	public function test_ard_catalog_entries__omits_ucp_entry_on_http_200_json_missing_ucp_object() {
		// Arrange
		$this->mock_ucp_http_response( 200, '{"version":"2026-04-08","services":{}}' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
	}

	public function test_ucp_profile_exists__caches_positive_result_without_second_http_request() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$home = trailingslashit( home_url() );

		// Act
		apply_filters( self::ENTRIES_FILTER, [], $home );
		$first_count = $this->http_request_count;
		apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertSame( 1, $first_count );
		$this->assertSame( 1, $this->http_request_count );
		$this->assertSame( '1', (string) get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
	}

	public function test_ucp_profile_exists__caches_negative_result_without_second_http_request() {
		// Arrange
		$this->mock_ucp_http_response( 404, 'Not Found' );
		$home = trailingslashit( home_url() );

		// Act
		apply_filters( self::ENTRIES_FILTER, [], $home );
		$first_count = $this->http_request_count;
		apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertSame( 1, $first_count );
		$this->assertSame( 1, $this->http_request_count );
		$this->assertSame( '0', (string) get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
	}

	public function test_flush_cache__clears_transient_and_triggers_fresh_probe() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$home = trailingslashit( home_url() );
		apply_filters( self::ENTRIES_FILTER, [], $home );
		$this->assertNotFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );

		// Act
		$this->discovery->flush_cache();
		$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
		apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertSame( 2, $this->http_request_count );
	}

	public function test_cache_invalidation__on_llms_txt_cache_invalidated() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );
		$this->assertNotFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );

		// Act
		do_action( 'elementor/agents/llms_txt/cache_invalidated', 0 );

		// Assert
		$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
	}

	public function test_cache_invalidation__on_woocommerce_feature_ucp_enabled_update() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );
		$ard_key = ( new Ard_Catalog() )->get_transient_key();
		set_transient( $ard_key, [ 'body' => 'cached' ], MINUTE_IN_SECONDS );
		$this->assertNotFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
		$this->assertNotFalse( get_transient( $ard_key ) );

		// Act
		do_action( 'update_option_woocommerce_feature_ucp_enabled', 'no', 'yes', 'woocommerce_feature_ucp_enabled' );

		// Assert
		$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
		$this->assertFalse( get_transient( $ard_key ) );
	}

	public function test_cache_invalidation__on_woocommerce_feature_ucp_enabled_add_option() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );
		$ard_key = ( new Ard_Catalog() )->get_transient_key();
		set_transient( $ard_key, [ 'body' => 'cached' ], MINUTE_IN_SECONDS );
		$this->assertNotFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
		$this->assertNotFalse( get_transient( $ard_key ) );

		// Act
		do_action( 'add_option_woocommerce_feature_ucp_enabled', 'woocommerce_feature_ucp_enabled', 'yes' );

		// Assert
		$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
		$this->assertFalse( get_transient( $ard_key ) );
	}

	public function test_flush_discovery_caches__does_not_reenter_llms_cache_invalidated() {
		// Arrange
		$ard_key = ( new Ard_Catalog() )->get_transient_key();
		set_transient( Ucp_Discovery::TRANSIENT_KEY, 1, MINUTE_IN_SECONDS );
		set_transient( $ard_key, [ 'body' => 'cached' ], MINUTE_IN_SECONDS );
		$action_count = 0;
		$counter      = static function () use ( &$action_count ) {
			$action_count++;
		};
		add_action( 'elementor/agents/llms_txt/cache_invalidated', $counter );

		try {
			// Act
			$this->discovery->flush_discovery_caches();

			// Assert
			$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
			$this->assertFalse( get_transient( $ard_key ) );
			$this->assertSame( 0, $action_count );
		} finally {
			remove_action( 'elementor/agents/llms_txt/cache_invalidated', $counter );
		}
	}

	public function test_llms_txt_cache_invalidated__clears_ucp_transient_without_recursion() {
		// Arrange
		set_transient( Ucp_Discovery::TRANSIENT_KEY, 1, MINUTE_IN_SECONDS );
		$action_count = 0;
		$counter      = static function () use ( &$action_count ) {
			$action_count++;
		};
		add_action( 'elementor/agents/llms_txt/cache_invalidated', $counter );

		try {
			// Act
			do_action( 'elementor/agents/llms_txt/cache_invalidated', 0 );

			// Assert
			$this->assertFalse( get_transient( Ucp_Discovery::TRANSIENT_KEY ) );
			$this->assertSame( 1, $action_count );
		} finally {
			remove_action( 'elementor/agents/llms_txt/cache_invalidated', $counter );
		}
	}

	public function test_ard_catalog_entries__subdirectory_home_emits_path_prefixed_identifier_and_url() {
		// Arrange
		$this->set_home_url( 'https://example.com/shop' );
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$home = trailingslashit( home_url() );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertCount( 1, $entries );
		$this->assertSame( 'urn:air:example.com:shop/ucp:profile', $entries[0]['identifier'] );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $entries[0]['identifier'] ) );
		$this->assertSame( 'https://example.com/shop/.well-known/ucp', $entries[0]['url'] );
		$this->assertSame( 1, $this->http_request_count );
		$this->assertStringContainsString( 'https://example.com/shop/.well-known/ucp', $this->last_probed_url ?? '' );
	}

	public function test_static_file__valid_ucp_detected_with_zero_http_requests() {
		// Arrange
		$this->write_temp_ucp_file( self::VALID_UCP_BODY );
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$home = trailingslashit( home_url() );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], $home );

		// Assert
		$this->assertCount( 1, $entries );
		$this->assertSame( 0, $this->http_request_count );
		$this->assertSame( Ucp_Discovery::ARD_DISPLAY_NAME, $entries[0]['displayName'] );
	}

	public function test_static_file__invalid_json_falls_back_to_http_probe() {
		// Arrange
		$this->write_temp_ucp_file( 'not-json' );
		$this->mock_ucp_http_response( 404, 'Not Found' );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertSame( [], $entries );
		$this->assertSame( 1, $this->http_request_count );
	}

	public function test_static_file__json_missing_ucp_falls_back_to_http_probe() {
		// Arrange
		$this->write_temp_ucp_file( '{"services":{}}' );
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );

		// Act
		$entries = apply_filters( self::ENTRIES_FILTER, [], trailingslashit( home_url() ) );

		// Assert
		$this->assertCount( 1, $entries );
		$this->assertSame( 1, $this->http_request_count );
	}

	public function test_ard_catalog_generate_content__includes_ucp_entry_without_doing_it_wrong() {
		// Arrange
		$this->mock_ucp_http_response( 200, self::VALID_UCP_BODY );
		$module      = \Elementor\Plugin::$instance->modules_manager->get_modules( 'agents' );
		$ard_catalog = new Ard_Catalog( $module );
		$caught      = [];

		$listener = static function ( $function, $message, $version ) use ( &$caught ) {
			$caught[] = [ $function, $message, $version ];
		};
		add_action( 'doing_it_wrong_run', $listener, 10, 3 );

		try {
			$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
			$method->setAccessible( true );

			// Act
			$content = $method->invoke( $ard_catalog );
		} finally {
			remove_action( 'doing_it_wrong_run', $listener, 10 );
		}

		// Assert
		$entries    = array_column( $content['entries'], null, 'identifier' );
		$identifier = 'urn:air:' . $this->get_host() . ':ucp:profile';
		$this->assertArrayHasKey( $identifier, $entries );
		$this->assertSame( [], $caught );
	}

	private function mock_ucp_http_response( int $status_code, string $body ): void {
		$this->last_probed_url = null;
		$this->http_mock       = function ( $preempt, $args, $url ) use ( $status_code, $body ) {
			if ( false === strpos( $url, '.well-known/ucp' ) ) {
				return $preempt;
			}

			$this->http_request_count++;
			$this->last_probed_url = $url;

			return [
				'headers'  => [],
				'body'     => $body,
				'response' => [ 'code' => $status_code, 'message' => '' ],
				'cookies'  => [],
				'filename' => null,
			];
		};

		add_filter( 'pre_http_request', $this->http_mock, 10, 3 );
	}

	private function mock_ucp_http_error( \WP_Error $error ): void {
		$this->http_mock = function ( $preempt, $args, $url ) use ( $error ) {
			if ( false === strpos( $url, '.well-known/ucp' ) ) {
				return $preempt;
			}

			$this->http_request_count++;
			$this->last_probed_url = $url;

			return $error;
		};

		add_filter( 'pre_http_request', $this->http_mock, 10, 3 );
	}

	private function set_home_url( string $url ): void {
		add_filter( 'home_url', static function () use ( $url ) {
			return $url;
		} );
		add_filter( 'pre_option_home', static function () use ( $url ) {
			return $url;
		} );
	}

	private function write_temp_ucp_file( string $contents ): void {
		$root      = Module::get_llms_file_root_path();
		$directory = $root . '.well-known';
		$file_path = $directory . '/ucp';

		if ( ! is_dir( $directory ) ) {
			wp_mkdir_p( $directory );
			$this->temp_ucp_dir = $directory;
		}

		file_put_contents( $file_path, $contents );
		$this->temp_ucp_file = $file_path;
	}

	private function cleanup_temp_ucp_file(): void {
		if ( $this->temp_ucp_file && file_exists( $this->temp_ucp_file ) ) {
			unlink( $this->temp_ucp_file );
		}

		if ( $this->temp_ucp_dir && is_dir( $this->temp_ucp_dir ) ) {
			$remaining = array_diff( scandir( $this->temp_ucp_dir ) ?: [], [ '.', '..' ] );
			if ( empty( $remaining ) ) {
				rmdir( $this->temp_ucp_dir );
			}
		}

		$this->temp_ucp_file = null;
		$this->temp_ucp_dir  = null;
	}

	private function get_host(): string {
		return (string) wp_parse_url( home_url(), PHP_URL_HOST );
	}
}
