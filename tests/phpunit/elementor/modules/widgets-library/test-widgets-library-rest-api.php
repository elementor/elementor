<?php

namespace Elementor\Testing\Modules\WidgetsLibrary;

use Elementor\Modules\WidgetsLibrary\Catalog;
use Elementor\Modules\WidgetsLibrary\Consent;
use Elementor\Modules\WidgetsLibrary\Version_Picker;
use Elementor\Modules\WidgetsLibrary\Widgets_Library_REST_API;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widgets_Library_REST_API extends Elementor_Test_Base {
	const ROUTE = '/elementor/v1/widgets-library';
	const SITE_VERSION = '4.6.0';

	private array $requested_urls = [];
	private $catalog;
	private int $catalog_status = \WP_Http::OK;

	public function setUp(): void {
		parent::setUp();

		delete_option( Catalog::CACHE_KEY );
		delete_transient( Catalog::RETRY_LIMIT_KEY );
		remove_all_actions( 'rest_api_init' );
		add_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10, 3 );

		$this->catalog = [ 'widgets' => [ $this->widget() ] ];

		$this->register_route( new Version_Picker( self::SITE_VERSION, self::SITE_VERSION ) );
	}

	public function tearDown(): void {
		remove_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10 );
		delete_option( Catalog::CACHE_KEY );
		delete_transient( Catalog::RETRY_LIMIT_KEY );

		global $wp_rest_server;
		$wp_rest_server = null;

		parent::tearDown();
	}

	public function mock_http_request( $preempt, $args, $url ) {
		$this->requested_urls[] = $url;

		return [
			'body' => wp_json_encode( $this->catalog ),
			'response' => [ 'code' => $this->catalog_status ],
		];
	}

	public function test_get__returns_the_list_without_zip_data() {
		// Arrange.
		$this->act_as_consenting_editor();

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::OK, $response->get_status() );
		$this->assertSame( [
			[
				'id' => 'pricing-card',
				'title' => 'Pricing card',
				'description' => 'A plan with a price',
				'keywords' => [ 'plan', 'price' ],
				'categories' => [ 'Cards' ],
				'added_at' => '2027-01-10',
				'images' => [ 'https://assets.elementor.com/widgets-library/v1/pricing-card/images/cover.webp' ],
				'required_version' => '4.6.0',
			],
		], $response->get_data()['data'] );
		$this->assertSame( [ 'https://assets.elementor.com/widgets-library/v1/catalog.json' ], $this->requested_urls );
	}

	public function test_get__keeps_the_line_breaks_of_the_description() {
		// Arrange.
		$this->act_as_consenting_editor();
		$description = "A plan with a price\n\nAnd a list of features";
		$this->catalog = [ 'widgets' => [ array_merge( $this->widget(), [ 'description' => $description ] ) ] ];

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( $description, $response->get_data()['data'][0]['description'] );
	}

	public function test_get__reads_the_catalog_from_the_cache_on_the_second_request() {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->send_request();

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertCount( 1, $response->get_data()['data'] );
		$this->assertCount( 1, $this->requested_urls );
	}

	public function test_get__retry_skips_the_cached_failure() {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->catalog_status = \WP_Http::SERVICE_UNAVAILABLE;
		$this->send_request();
		$this->catalog_status = \WP_Http::OK;

		// Act.
		$response_without_retry = $this->send_request();
		$response_with_retry = $this->send_request( [ 'retry' => 'true' ] );
		$next_response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::SERVICE_UNAVAILABLE, $response_without_retry->get_status() );
		$this->assertSame( \WP_Http::OK, $response_with_retry->get_status() );
		$this->assertSame( \WP_Http::OK, $next_response->get_status() );
		$this->assertCount( 2, $this->requested_urls );
	}

	public function test_get__repeated_retries_request_the_catalog_once_until_the_limit_expires() {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->catalog_status = \WP_Http::SERVICE_UNAVAILABLE;
		$this->send_request();

		// Act.
		$this->send_request( [ 'retry' => 'true' ] );
		$response = $this->send_request( [ 'retry' => 'true' ] );

		// Assert.
		$this->assertSame( \WP_Http::SERVICE_UNAVAILABLE, $response->get_status() );
		$this->assertCount( 2, $this->requested_urls );

		// Act.
		delete_transient( Catalog::RETRY_LIMIT_KEY );
		$this->send_request( [ 'retry' => 'true' ] );

		// Assert.
		$this->assertCount( 3, $this->requested_urls );
	}

	public function test_get__leaves_out_widgets_the_site_does_not_support() {
		// Arrange.
		$this->act_as_consenting_editor();
		$unsupported_widget = array_merge( $this->widget(), [ 'id' => 'unsupported', 'versions' => [ $this->version( '1.0.0', '4.8.0' ) ] ] );
		$this->catalog = [ 'widgets' => [ $unsupported_widget, $this->widget() ] ];

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( [ 'pricing-card' ], array_column( $response->get_data()['data'], 'id' ) );
	}

	public function test_get__returns_an_empty_list_when_no_widget_is_supported() {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->register_route( new Version_Picker( '4.5.0', null ) );

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::OK, $response->get_status() );
		$this->assertSame( [], $response->get_data()['data'] );
	}

	/**
	 * @dataProvider malformed_widget_provider
	 */
	public function test_get__skips_a_malformed_widget( $malformed_widget ) {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->catalog = [ 'widgets' => [ $malformed_widget, $this->widget() ] ];

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::OK, $response->get_status() );
		$this->assertSame( [ 'pricing-card' ], array_column( $response->get_data()['data'], 'id' ) );
	}

	public function malformed_widget_provider(): array {
		$broken = fn ( array $changes ) => [ array_merge( $this->widget(), [ 'id' => 'broken' ], $changes ) ];

		return [
			'not an array' => [ 'broken' ],
			'only an id' => [ [ 'id' => 'broken' ] ],
			'empty id' => $broken( [ 'id' => '' ] ),
			'blank title' => $broken( [ 'title' => ' ' ] ),
			'title is not a string' => $broken( [ 'title' => [ 'Broken' ] ] ),
			'description is null' => $broken( [ 'description' => null ] ),
			'keywords is a string' => $broken( [ 'keywords' => 'plan' ] ),
			'keyword is not a string' => $broken( [ 'keywords' => [ [ 'plan' ] ] ] ),
			'categories is a string' => $broken( [ 'categories' => 'Cards' ] ),
			'category is not a string' => $broken( [ 'categories' => [ [ 'Cards' ] ] ] ),
			'no categories' => $broken( [ 'categories' => [] ] ),
			'images is a string' => $broken( [ 'images' => 'broken/images/cover.webp' ] ),
			'image is not a string' => $broken( [ 'images' => [ [ 'cover.webp' ] ] ] ),
			'no images' => $broken( [ 'images' => [] ] ),
			'versions is a string' => $broken( [ 'versions' => '1.0.0' ] ),
			'no versions' => $broken( [ 'versions' => [] ] ),
			'version is not an array' => $broken( [ 'versions' => [ '1.0.0' ] ] ),
			'version without minimums' => $broken( [ 'versions' => [ [ 'version' => '1.0.0' ] ] ] ),
			'version with an empty file' => $broken( [ 'versions' => [ array_merge( $this->version( '1.0.0', '4.6.0' ), [ 'file' => '' ] ) ] ] ),
			'invalid minimum version' => $broken( [ 'versions' => [ array_merge( $this->version( '1.0.0', '4.6.0' ), [ 'minimum_core_version' => 'latest' ] ) ] ] ),
		];
	}

	public function test_get__ignores_only_the_malformed_version_of_a_widget() {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->catalog = [ 'widgets' => [ array_merge( $this->widget(), [ 'versions' => [ 'broken', $this->version( '1.0.1', '4.6.0' ) ] ] ) ] ];

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( [ 'pricing-card' ], array_column( $response->get_data()['data'], 'id' ) );
	}

	/**
	 * @dataProvider unavailable_catalog_provider
	 */
	public function test_get__responds_with_503_when_the_catalog_cannot_be_loaded( $catalog, int $status ) {
		// Arrange.
		$this->act_as_consenting_editor();
		$this->catalog = $catalog;
		$this->catalog_status = $status;

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::SERVICE_UNAVAILABLE, $response->get_status() );
		$this->assertSame( Widgets_Library_REST_API::ERROR_CATALOG_UNAVAILABLE, $response->get_data()['code'] );
	}

	public function unavailable_catalog_provider(): array {
		return [
			'failed request' => [ [ 'widgets' => [ $this->widget() ] ], \WP_Http::INTERNAL_SERVER_ERROR ],
			'unexpected body' => [ 'not a catalog', \WP_Http::OK ],
			'empty widgets list' => [ [ 'widgets' => [] ], \WP_Http::OK ],
		];
	}

	public function test_get__is_unauthorized_when_logged_out() {
		// Arrange.
		wp_set_current_user( 0 );

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::UNAUTHORIZED, $response->get_status() );
		$this->assertSame( [], $this->requested_urls );
	}

	public function test_get__is_forbidden_for_a_subscriber() {
		// Arrange.
		$this->act_as_subscriber();

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertSame( [], $this->requested_urls );
	}

	/**
	 * @dataProvider list_params_provider
	 */
	public function test_get__requests_nothing_before_the_user_consents( array $params ) {
		// Arrange.
		$this->act_as_editor();

		// Act.
		$response = $this->send_request( $params );

		// Assert.
		$this->assertSame( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertSame( Widgets_Library_REST_API::ERROR_CONSENT_REQUIRED, $response->get_data()['code'] );
		$this->assertSame( [], $this->requested_urls );
	}

	public function list_params_provider(): array {
		return [
			'first load' => [ [] ],
			'retry' => [ [ 'retry' => 'true' ] ],
		];
	}

	public function test_get__asks_again_when_the_consent_version_is_outdated() {
		// Arrange.
		$this->act_as_editor();
		update_user_meta( get_current_user_id(), Consent::META_KEY, [ 'version' => Consent::VERSION - 1 ] );

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( Widgets_Library_REST_API::ERROR_CONSENT_REQUIRED, $response->get_data()['code'] );
	}

	public function test_consent__is_saved_and_the_list_loads() {
		// Arrange.
		$this->act_as_editor();

		// Act.
		$consent_response = $this->send_consent();
		$first_response = $this->send_request();
		$second_response = $this->send_request();

		// Assert.
		$this->assertSame( \WP_Http::OK, $consent_response->get_status() );
		$this->assertSame( \WP_Http::OK, $first_response->get_status() );
		$this->assertSame( \WP_Http::OK, $second_response->get_status() );
	}

	public function test_consent__does_not_apply_to_another_user() {
		// Arrange.
		$this->act_as_consenting_editor();
		wp_set_current_user( $this->factory()->user->create( [ 'role' => 'editor' ] ) );

		// Act.
		$response = $this->send_request();

		// Assert.
		$this->assertSame( Widgets_Library_REST_API::ERROR_CONSENT_REQUIRED, $response->get_data()['code'] );
		$this->assertSame( [], $this->requested_urls );
	}

	public function test_consent__is_unauthorized_when_logged_out() {
		// Arrange.
		wp_set_current_user( 0 );

		// Act.
		$response = $this->send_consent();

		// Assert.
		$this->assertSame( \WP_Http::UNAUTHORIZED, $response->get_status() );
	}

	public function test_consent__is_forbidden_for_a_subscriber() {
		// Arrange.
		$this->act_as_subscriber();

		// Act.
		$response = $this->send_consent();

		// Assert.
		$this->assertSame( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertFalse( metadata_exists( 'user', get_current_user_id(), Consent::META_KEY ) );
	}

	private function act_as_consenting_editor(): void {
		$this->act_as_editor();
		( new Consent() )->give();
	}

	private function send_consent(): \WP_REST_Response {
		return rest_do_request( new \WP_REST_Request( \WP_REST_Server::CREATABLE, self::ROUTE . '/consent' ) );
	}

	private function register_route( Version_Picker $version_picker ): void {
		remove_all_actions( 'rest_api_init' );

		( new Widgets_Library_REST_API( new Catalog(), $version_picker, new Consent() ) )->register_hooks();

		global $wp_rest_server;
		$wp_rest_server = new \WP_REST_Server();

		do_action( 'rest_api_init' );
	}

	private function send_request( array $params = [] ): \WP_REST_Response {
		$request = new \WP_REST_Request( 'GET', self::ROUTE );
		$request->set_query_params( $params );

		return rest_do_request( $request );
	}

	private function widget(): array {
		return [
			'id' => 'pricing-card',
			'title' => 'Pricing card',
			'description' => 'A plan with a price',
			'keywords' => [ 'plan', 'price' ],
			'categories' => [ 'Cards' ],
			'added_at' => '2027-01-10',
			'images' => [ 'pricing-card/images/cover.webp' ],
			'versions' => [
				$this->version( '2.0.0', '4.8.0' ),
				$this->version( '1.0.1', '4.6.0' ),
			],
		];
	}

	private function version( string $version, string $minimum_version ): array {
		return [
			'version' => $version,
			'minimum_core_version' => $minimum_version,
			'minimum_pro_version' => $minimum_version,
			'file' => "pricing-card/$version.zip",
			'checksum' => 'sha256:abc',
		];
	}
}
