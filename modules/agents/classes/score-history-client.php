<?php

namespace Elementor\Modules\Agents\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Score_History_Client {

	/**
	 * Sibling of Scanner_Client::DEFAULT_API_URL (.../wordpress/scan).
	 * Keep behind filters — worker contracts are not live yet.
	 *
	 * @see Scanner_Client::DEFAULT_API_URL
	 */
	const DEFAULT_HISTORY_URL = 'https://my.elementor.com/apps/api/v1/is-agentic/wordpress/score-history';

	const DEFAULT_BENCHMARK_URL = 'https://my.elementor.com/apps/api/v1/is-agentic/wordpress/benchmark';

	const DEFAULT_TIMEOUT = 30;

	const ERROR_CODE = 'agents_score_history_failed';

	private Scanner_Client $scanner_client;

	public function __construct( ?Scanner_Client $scanner_client = null ) {
		$this->scanner_client = $scanner_client ?? new Scanner_Client();
	}

	/**
	 * @return array|\WP_Error Decoded history payload, or an error with `status` data.
	 */
	public function get_history( string $from_utc, string $to_utc ) {
		/**
		 * Short-circuit the score-history worker call with a mocked response.
		 * Return a non-null array to skip the HTTP request (used until the
		 * worker endpoints ship). Return null to call the worker.
		 *
		 * @param array|null $response Mock response, or null to fetch remotely.
		 * @param string     $from_utc Range start (UTC ISO-8601).
		 * @param string     $to_utc   Range end (UTC ISO-8601).
		 */
		$mocked = apply_filters( 'elementor/agents/scanner/score_history_response', null, $from_utc, $to_utc );

		if ( is_array( $mocked ) ) {
			return $mocked;
		}

		$url = add_query_arg(
			[
				'url' => $this->scanner_client->get_site_url(),
				'from' => $from_utc,
				'to' => $to_utc,
			],
			$this->get_history_url()
		);

		return $this->get_json( $url );
	}

	/**
	 * @return array|\WP_Error Decoded benchmark payload, or an error with `status` data.
	 */
	public function get_benchmark() {
		/**
		 * Short-circuit the score-benchmark worker call with a mocked response.
		 * Return a non-null array to skip the HTTP request. Return null to call
		 * the worker.
		 *
		 * @param array|null $response Mock response, or null to fetch remotely.
		 */
		$mocked = apply_filters( 'elementor/agents/scanner/score_benchmark_response', null );

		if ( is_array( $mocked ) ) {
			return $mocked;
		}

		return $this->get_json( $this->get_benchmark_url() );
	}

	public function get_history_url(): string {
		/**
		 * Filters the score-history worker endpoint.
		 *
		 * @param string $url History service URL.
		 */
		return (string) apply_filters( 'elementor/agents/scanner/score_history_url', self::DEFAULT_HISTORY_URL );
	}

	public function get_benchmark_url(): string {
		/**
		 * Filters the score-benchmark worker endpoint.
		 *
		 * @param string $url Benchmark service URL.
		 */
		return (string) apply_filters( 'elementor/agents/scanner/benchmark_url', self::DEFAULT_BENCHMARK_URL );
	}

	/**
	 * @return array|\WP_Error
	 */
	private function get_json( string $url ) {
		$response = wp_remote_get( $url, [
			'timeout' => $this->get_timeout(),
			'headers' => [
				'Accept' => 'application/json',
			],
		] );

		if ( is_wp_error( $response ) ) {
			return $this->error(
				Scanner_Client::HTTP_BAD_GATEWAY,
				__( 'We couldn\'t reach the score history service.', 'elementor' )
			);
		}

		$status = (int) wp_remote_retrieve_response_code( $response );
		$body = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( Scanner_Client::HTTP_OK !== $status ) {
			$message = is_array( $body ) && isset( $body['error'] ) && is_string( $body['error'] )
				? $body['error']
				: __( 'The score history request failed.', 'elementor' );

			return $this->error( Scanner_Client::HTTP_BAD_GATEWAY, $message );
		}

		if ( ! is_array( $body ) ) {
			return $this->error(
				Scanner_Client::HTTP_BAD_GATEWAY,
				__( 'The score history service returned an unexpected response.', 'elementor' )
			);
		}

		return $body;
	}

	private function get_timeout(): int {
		/**
		 * Filters how long (in seconds) to wait for score-history worker calls.
		 *
		 * @param int $timeout Request timeout in seconds.
		 */
		return max( 1, (int) apply_filters( 'elementor/agents/scanner/score_history_timeout', self::DEFAULT_TIMEOUT ) );
	}

	private function error( int $status, string $message ): \WP_Error {
		return new \WP_Error( self::ERROR_CODE, $message, [
			'status' => $status,
		] );
	}
}
