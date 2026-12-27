<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Common\Modules\EventsManager\RestApi;

use Elementor\Core\Common\Modules\EventsManager\RestApi\Ga4_Proxy_REST_API;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Ga4_Proxy_REST_API extends Elementor_Test_Base {

	private $request_sent = false;

	public function setUp(): void {
		parent::setUp();

		global $wp_rest_server;

		$wp_rest_server = new \WP_REST_Server();

		( new Ga4_Proxy_REST_API() )->register_hooks();

		do_action( 'rest_api_init' );

		$this->request_sent = false;

		// Analytics must never reach the network in tests, whatever the gating decides.
		add_filter( 'pre_http_request', function ( $preempt ) {
			$this->request_sent = true;

			return $preempt;
		} );
	}

	private function valid_request(): \WP_REST_Request {
		$request = new \WP_REST_Request( 'POST', '/elementor/v1/events/ga4' );
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body( wp_json_encode( [
			'client_id' => 'client-123',
			'events' => [
				[ 'name' => 'page_view', 'params' => [ 'step' => 1 ] ],
			],
		] ) );

		return $request;
	}

	public function test_registers_the_ga4_route() {
		// Act
		$routes = $GLOBALS['wp_rest_server']->get_routes();

		// Assert
		$this->assertArrayHasKey( '/elementor/v1/events/ga4', $routes );
	}

	public function test_route_rejects_anonymous_users() {
		// Act
		$response = $GLOBALS['wp_rest_server']->dispatch( $this->valid_request() );

		// Assert
		$this->assertEquals( 401, $response->get_status() );
	}

	public function test_route_rejects_users_without_edit_posts_capability() {
		// Arrange
		$this->act_as_subscriber();

		// Act
		$response = $GLOBALS['wp_rest_server']->dispatch( $this->valid_request() );

		// Assert
		$this->assertEquals( 403, $response->get_status() );
	}

	public function test_route_rejects_unsupported_http_method() {
		// Arrange
		$this->act_as_admin();

		$request = new \WP_REST_Request( 'GET', '/elementor/v1/events/ga4' );

		// Act
		$response = $GLOBALS['wp_rest_server']->dispatch( $request );

		// Assert
		$this->assertEquals( 404, $response->get_status() );
	}

	/**
	 * The build never injects a GA4 api_secret into the test environment, so the feature is dark:
	 * the route must accept the request, send nothing, and not error. This is the legal guarantee
	 * that the merged-but-unprovisioned feature is inert.
	 */
	public function test_is_a_dark_noop_when_ga4_is_not_enabled() {
		// Arrange
		$this->act_as_admin();

		// Act
		$response = $GLOBALS['wp_rest_server']->dispatch( $this->valid_request() );

		// Assert
		$this->assertEquals( 204, $response->get_status() );
		$this->assertFalse( $this->request_sent );
	}

	public function test_collect_url_points_at_the_ga4_route() {
		// Assert
		$this->assertStringEndsWith( '/elementor/v1/events/ga4', Ga4_Proxy_REST_API::get_collect_url() );
	}

	private function sanitize_events( array $events ) {
		$method = new \ReflectionMethod( Ga4_Proxy_REST_API::class, 'sanitize_events' );
		$method->setAccessible( true );

		return $method->invoke( new Ga4_Proxy_REST_API(), $events );
	}

	public function test_sanitize_rejects_a_batch_with_an_unknown_event_name() {
		// Act
		$result = $this->sanitize_events( [
			[ 'name' => 'page_view', 'params' => [ 'step' => 1 ] ],
			[ 'name' => 'arbitrary_event_name', 'params' => [] ],
		] );

		// Assert - the whole batch is rejected so one bad event cannot smuggle others through.
		$this->assertNull( $result );
	}

	public function test_sanitize_accepts_the_allowed_event_names() {
		// Act
		$result = $this->sanitize_events( [
			[ 'name' => 'page_view', 'params' => [] ],
			[ 'name' => 'element_click', 'params' => [] ],
		] );

		// Assert
		$this->assertCount( 2, $result );
		$this->assertSame( 'page_view', $result[0]['name'] );
		$this->assertSame( 'element_click', $result[1]['name'] );
	}

	public function test_sanitize_strips_non_scalar_param_values() {
		// Act
		$result = $this->sanitize_events( [
			[
				'name' => 'element_click',
				'params' => [
					'element_name' => 'skip',
					'step' => [ 'evil' => 'payload' ],
					'english_text' => 'Skip',
				],
			],
		] );

		// Assert - non-scalar param values are dropped; scalar values remain.
		$this->assertSame(
			[ 'element_name' => 'skip', 'english_text' => 'Skip' ],
			$result[0]['params']
		);
	}

	public function test_collect_rejects_an_oversized_client_id() {
		// Arrange
		$this->act_as_admin();

		$request = $this->valid_request();
		$payload = json_decode( $request->get_body(), true );
		$payload['client_id'] = str_repeat( 'a', 257 );
		$request->set_body( wp_json_encode( $payload ) );

		// Act
		$response = $GLOBALS['wp_rest_server']->dispatch( $request );

		// Assert
		$this->assertEquals( 400, $response->get_status() );
		$this->assertFalse( $this->request_sent );
	}

	public function test_sanitize_strips_params_outside_the_spec() {
		// Act
		$result = $this->sanitize_events( [
			[
				'name' => 'element_click',
				'params' => [
					'element_name' => 'skip',
					'step' => 1,
					'evil_custom_dimension' => 'injected',
					'user_email' => 'leak@example.com',
				],
			],
		] );

		// Assert - only spec params survive.
		$this->assertSame(
			[ 'element_name' => 'skip', 'step' => 1 ],
			$result[0]['params']
		);
	}
}
