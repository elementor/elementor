<?php

namespace Elementor\Modules\Agents\Classes;

use Elementor\Core\Utils\Api\Error_Builder;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Score_History_Service {

	const RANGE_7D = '7d';

	const RANGE_30D = '30d';

	const RANGE_90D = '90d';

	const RANGE_CUSTOM = 'custom';

	const VALID_RANGES = [
		self::RANGE_7D,
		self::RANGE_30D,
		self::RANGE_90D,
		self::RANGE_CUSTOM,
	];

	const PRESET_DAYS = [
		self::RANGE_7D => 7,
		self::RANGE_30D => 30,
		self::RANGE_90D => 90,
	];

	const DATE_FORMAT = 'Y-m-d';

	const VALIDATION_ERROR_CODE = 'agents_score_history_invalid';

	private Score_History_Client $client;

	private Score_History_Cache $cache;

	public function __construct( ?Score_History_Client $client = null, ?Score_History_Cache $cache = null ) {
		$this->client = $client ?? new Score_History_Client();
		$this->cache = $cache ?? new Score_History_Cache();
	}

	public function register_hooks(): void {
		add_action( 'elementor/agents/scanner/report_saved', [ $this->cache, 'clear_all' ] );
	}

	/**
	 * @return array|\WP_Error
	 */
	public function get_score_history( string $range, ?string $from = null, ?string $to = null ) {
		$bounds = $this->resolve_bounds( $range, $from, $to );

		if ( is_wp_error( $bounds ) ) {
			return $bounds;
		}

		$cache_key = $this->cache->build_key( $range, $bounds['from_utc'], $bounds['to_utc'] );
		$cached = $this->cache->get( $cache_key );

		if ( null !== $cached ) {
			return $cached;
		}

		$history = $this->client->get_history( $bounds['from_utc'], $bounds['to_utc'] );

		if ( is_wp_error( $history ) ) {
			return $this->history_error( $history );
		}

		$benchmark = $this->client->get_benchmark();
		$average = null;

		if ( ! is_wp_error( $benchmark ) && array_key_exists( 'average', $benchmark ) ) {
			$average = null === $benchmark['average'] ? null : (float) $benchmark['average'];
		}

		$payload = [
			'range' => $range,
			'from' => $bounds['from_date'],
			'to' => $bounds['to_date'],
			'fromUtc' => $bounds['from_utc'],
			'toUtc' => $bounds['to_utc'],
			'firstScannedAt' => $history['firstScannedAt'] ?? null,
			'previous' => $history['previous'] ?? null,
			'points' => $this->normalize_points( $history['points'] ?? [] ),
			'average' => $average,
		];

		$this->cache->set( $cache_key, $payload );

		return $payload;
	}

	/**
	 * @return array{from_date: string, to_date: string, from_utc: string, to_utc: string}|\WP_Error
	 */
	public function resolve_bounds( string $range, ?string $from, ?string $to ) {
		if ( ! in_array( $range, self::VALID_RANGES, true ) ) {
			return $this->validation_error( __( 'Invalid score history range.', 'elementor' ) );
		}

		$timezone = wp_timezone();

		if ( self::RANGE_CUSTOM === $range ) {
			if ( ! $this->is_valid_date( $from ) || ! $this->is_valid_date( $to ) ) {
				return $this->validation_error( __( 'Custom range requires valid from and to dates.', 'elementor' ) );
			}

			if ( $from > $to ) {
				return $this->validation_error( __( 'The from date must be on or before the to date.', 'elementor' ) );
			}

			$from_date = $from;
			$to_date = $to;
		} else {
			$days = self::PRESET_DAYS[ $range ];
			$to_local = new \DateTimeImmutable( 'today', $timezone );
			$from_local = $to_local->modify( '-' . ( $days - 1 ) . ' days' );
			$from_date = $from_local->format( self::DATE_FORMAT );
			$to_date = $to_local->format( self::DATE_FORMAT );
		}

		$from_start = \DateTimeImmutable::createFromFormat( '!Y-m-d', $from_date, $timezone );
		$to_end = \DateTimeImmutable::createFromFormat( '!Y-m-d', $to_date, $timezone );

		if ( ! $from_start || ! $to_end ) {
			return $this->validation_error( __( 'Unable to resolve the requested date range.', 'elementor' ) );
		}

		$to_end = $to_end->setTime( 23, 59, 59 );
		$utc = new \DateTimeZone( 'UTC' );

		return [
			'from_date' => $from_date,
			'to_date' => $to_date,
			'from_utc' => $from_start->setTimezone( $utc )->format( 'Y-m-d\TH:i:s\Z' ),
			'to_utc' => $to_end->setTimezone( $utc )->format( 'Y-m-d\TH:i:s\Z' ),
		];
	}

	private function is_valid_date( ?string $date ): bool {
		if ( ! is_string( $date ) || 1 !== preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) ) {
			return false;
		}

		$parsed = \DateTimeImmutable::createFromFormat( '!Y-m-d', $date );

		return $parsed && $parsed->format( self::DATE_FORMAT ) === $date;
	}

	/**
	 * @param mixed $points
	 * @return array<int, array{scannedAt: string, score: float}>
	 */
	private function normalize_points( $points ): array {
		if ( ! is_array( $points ) ) {
			return [];
		}

		$normalized = [];

		foreach ( $points as $point ) {
			if ( ! is_array( $point ) || ! isset( $point['scannedAt'], $point['score'] ) ) {
				continue;
			}

			if ( ! is_string( $point['scannedAt'] ) || ! is_numeric( $point['score'] ) ) {
				continue;
			}

			$normalized[] = [
				'scannedAt' => $point['scannedAt'],
				'score' => (float) $point['score'],
			];
		}

		return $normalized;
	}

	private function validation_error( string $message ): \WP_Error {
		return Error_Builder::make( self::VALIDATION_ERROR_CODE, Scanner_Client::HTTP_BAD_REQUEST )
			->set_message( $message )
			->build();
	}

	private function history_error( \WP_Error $error ): \WP_Error {
		$data = (array) $error->get_error_data();
		$status = (int) ( $data['status'] ?? Scanner_Client::HTTP_BAD_GATEWAY );

		return Error_Builder::make( $error->get_error_code(), $status )
			->set_message( $error->get_error_message() )
			->build();
	}
}
