<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Classes\Score_History_Cache;
use Elementor\Modules\Agents\Classes\Score_History_Rest_Api;
use Elementor\Modules\Agents\Classes\Score_History_Service;
use Elementor\Modules\Agents\Classes\Scanner_Client;
use Elementor\Modules\Agents\Classes\Scanner_Orchestrator;
use Elementor\Modules\Agents\Classes\Scanner_Report_Store;
use Elementor\Modules\Agents\Classes\Scanner_Rest_Api;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Score_History_Rest_Api extends Elementor_Test_Base {

	const ROUTE = '/elementor/v1/agents-ready/score-history';

	const SCAN_ROUTE = '/elementor/v1/agents-ready/scan';

	private int $history_calls = 0;

	private int $benchmark_calls = 0;

	public function setUp(): void {
		parent::setUp();

		global $wp_rest_server;

		$wp_rest_server = new \WP_REST_Server();

		$store = new Scanner_Report_Store();
		$orchestrator = new Scanner_Orchestrator( new Scanner_Client(), $store );
		( new Scanner_Rest_Api( $orchestrator ) )->register_hooks();
		( new Score_History_Rest_Api() )->register_hooks();

		do_action( 'rest_api_init' );

		$this->history_calls = 0;
		$this->benchmark_calls = 0;

		add_filter( 'elementor/agents/scanner/score_history_enabled', '__return_true' );
		( new Score_History_Cache() )->clear_all();
		delete_option( Scanner_Report_Store::OPTION_LAST_REPORT );
		delete_transient( Scanner_Report_Store::TRANSIENT_RETRY_AT );
		update_option( 'timezone_string', 'America/New_York' );
	}

	public function tearDown(): void {
		remove_all_filters( 'elementor/agents/scanner/score_history_enabled' );
		remove_all_filters( 'elementor/agents/scanner/score_history_response' );
		remove_all_filters( 'elementor/agents/scanner/score_benchmark_response' );
		remove_all_filters( 'pre_http_request' );
		( new Score_History_Cache() )->clear_all();
		delete_option( Scanner_Report_Store::OPTION_LAST_REPORT );
		delete_transient( Scanner_Report_Store::TRANSIENT_RETRY_AT );
		delete_option( 'timezone_string' );

		parent::tearDown();
	}

	private function dispatch( array $params = [] ): \WP_REST_Response {
		$request = new \WP_REST_Request( 'GET', self::ROUTE );

		foreach ( $params as $key => $value ) {
			$request->set_param( $key, $value );
		}

		return rest_get_server()->dispatch( $request );
	}

	private function mock_worker_http( ?array $history_body = null, ?array $benchmark_body = null, int $history_status = 200, int $benchmark_status = 200 ): void {
		add_filter( 'pre_http_request', function ( $preempt, $args, $url ) use ( $history_body, $benchmark_body, $history_status, $benchmark_status ) {
			if ( false !== strpos( $url, 'score-history' ) ) {
				$this->history_calls++;

				return [
					'response' => [ 'code' => $history_status ],
					'body' => wp_json_encode( null === $history_body ? [ 'error' => 'history failed' ] : $history_body ),
				];
			}

			if ( false !== strpos( $url, 'benchmark' ) ) {
				$this->benchmark_calls++;

				return [
					'response' => [ 'code' => $benchmark_status ],
					'body' => wp_json_encode( null === $benchmark_body ? [ 'error' => 'benchmark failed' ] : $benchmark_body ),
				];
			}

			if ( Scanner_Client::DEFAULT_API_URL === $url ) {
				return [
					'response' => [ 'code' => 200 ],
					'body' => wp_json_encode( [
						'url' => home_url(),
						'score' => 64,
						'scannedAt' => gmdate( 'c' ),
						'retryAt' => gmdate( 'c', time() + 300 ),
						'layers' => [],
						'checks' => [],
					] ),
				];
			}

			return $preempt;
		}, 10, 3 );
	}

	private function sample_history(): array {
		return [
			'url' => home_url( '/' ),
			'from' => '2026-12-01T05:00:00Z',
			'to' => '2026-12-08T04:59:59Z',
			'firstScannedAt' => '2026-11-01T12:00:00Z',
			'previous' => null,
			'points' => [
				[ 'scannedAt' => '2026-12-02T15:00:00Z', 'score' => 42 ],
				[ 'scannedAt' => '2026-12-05T15:00:00Z', 'score' => 55 ],
			],
		];
	}

	private function sample_benchmark(): array {
		return [
			'average' => 33.5,
			'sampleSize' => 120,
			'minSample' => 30,
			'windowDays' => 30,
			'computedAt' => '2026-12-08T00:00:00Z',
		];
	}

	public function test_score_history__rejects_users_without_manage_options() {
		// Arrange
		$this->act_as_subscriber();
		$this->mock_worker_http( $this->sample_history(), $this->sample_benchmark() );

		// Act
		$response = $this->dispatch( [ 'range' => '7d' ] );

		// Assert
		$this->assertSame( 403, $response->get_status() );
		$this->assertSame( 0, $this->history_calls );
	}

	public function test_score_history__returns_404_when_feature_flag_is_off() {
		// Arrange
		$this->act_as_admin();
		remove_all_filters( 'elementor/agents/scanner/score_history_enabled' );
		add_filter( 'elementor/agents/scanner/score_history_enabled', '__return_false' );
		$this->mock_worker_http( $this->sample_history(), $this->sample_benchmark() );

		// Act
		$response = $this->dispatch( [ 'range' => '7d' ] );

		// Assert
		$this->assertSame( 404, $response->get_status() );
		$this->assertSame( 0, $this->history_calls );
	}

	public function test_score_history__rejects_invalid_range() {
		// Arrange
		$this->act_as_admin();

		// Act
		$response = $this->dispatch( [ 'range' => '1y' ] );

		// Assert
		$this->assertSame( 400, $response->get_status() );
	}

	public function test_score_history__requires_valid_custom_dates_in_order() {
		// Arrange
		$this->act_as_admin();

		// Act
		$missing = $this->dispatch( [ 'range' => 'custom' ] );
		$reversed = $this->dispatch( [
			'range' => 'custom',
			'from' => '2026-12-10',
			'to' => '2026-12-01',
		] );
		$invalid = $this->dispatch( [
			'range' => 'custom',
			'from' => 'not-a-date',
			'to' => '2026-12-01',
		] );

		// Assert
		$this->assertSame( 400, $missing->get_status() );
		$this->assertSame( 400, $reversed->get_status() );
		$this->assertSame( 400, $invalid->get_status() );
	}

	public function test_score_history__converts_site_timezone_bounds_to_utc() {
		// Arrange
		$this->act_as_admin();
		$service = new Score_History_Service();

		// Act
		$bounds = $service->resolve_bounds( 'custom', '2026-07-04', '2026-07-04' );

		// Assert
		$this->assertSame( '2026-07-04T04:00:00Z', $bounds['from_utc'] );
		$this->assertSame( '2026-07-05T03:59:59Z', $bounds['to_utc'] );
	}

	public function test_score_history__uses_mock_filters_and_caches_by_range() {
		// Arrange
		$this->act_as_admin();
		$history_hits = 0;
		$benchmark_hits = 0;

		add_filter( 'elementor/agents/scanner/score_history_response', function () use ( &$history_hits ) {
			$history_hits++;

			return $this->sample_history();
		} );
		add_filter( 'elementor/agents/scanner/score_benchmark_response', function () use ( &$benchmark_hits ) {
			$benchmark_hits++;

			return $this->sample_benchmark();
		} );
		$this->mock_worker_http( $this->sample_history(), $this->sample_benchmark() );

		// Act
		$first = $this->dispatch( [ 'range' => '7d' ] );
		$second = $this->dispatch( [ 'range' => '7d' ] );

		// Assert
		$this->assertSame( 200, $first->get_status() );
		$this->assertSame( 200, $second->get_status() );
		$this->assertSame( 1, $history_hits );
		$this->assertSame( 1, $benchmark_hits );
		$this->assertSame( 0, $this->history_calls );
		$this->assertSame( 33.5, $first->get_data()['data']['average'] );
		$this->assertCount( 2, $first->get_data()['data']['points'] );
		$this->assertSame( $first->get_data()['data'], $second->get_data()['data'] );
	}

	public function test_score_history__returns_null_average_when_benchmark_fails() {
		// Arrange
		$this->act_as_admin();
		$this->mock_worker_http( $this->sample_history(), null, 200, 500 );

		// Act
		$response = $this->dispatch( [ 'range' => '30d' ] );

		// Assert
		$this->assertSame( 200, $response->get_status() );
		$this->assertNull( $response->get_data()['data']['average'] );
		$this->assertSame( 1, $this->history_calls );
		$this->assertSame( 1, $this->benchmark_calls );
	}

	public function test_score_history__returns_502_when_history_fails() {
		// Arrange
		$this->act_as_admin();
		$this->mock_worker_http( null, $this->sample_benchmark(), 500, 200 );

		// Act
		$response = $this->dispatch( [ 'range' => '90d' ] );

		// Assert
		$this->assertSame( 502, $response->get_status() );
		$this->assertSame( 1, $this->history_calls );
		$this->assertSame( 0, $this->benchmark_calls );
	}

	public function test_score_history__clears_cache_after_a_successful_scan() {
		// Arrange
		$this->act_as_admin();
		$history_hits = 0;

		add_filter( 'elementor/agents/scanner/score_history_response', function () use ( &$history_hits ) {
			$history_hits++;

			return $this->sample_history();
		} );
		add_filter( 'elementor/agents/scanner/score_benchmark_response', function () {
			return $this->sample_benchmark();
		} );
		$this->mock_worker_http( $this->sample_history(), $this->sample_benchmark() );

		$this->dispatch( [ 'range' => '7d' ] );
		$this->assertSame( 1, $history_hits );

		$scan_request = new \WP_REST_Request( 'POST', self::SCAN_ROUTE );
		$scan_response = rest_get_server()->dispatch( $scan_request );
		$this->assertSame( 200, $scan_response->get_status() );

		// Act
		$this->dispatch( [ 'range' => '7d' ] );

		// Assert
		$this->assertSame( 2, $history_hits );
	}
}
