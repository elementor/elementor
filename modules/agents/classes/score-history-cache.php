<?php

namespace Elementor\Modules\Agents\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Score_History_Cache {

	const TRANSIENT_PREFIX = 'elementor_agents_score_history_';

	const TTL_SECONDS = 600;

	const INDEX_OPTION = 'elementor_agents_score_history_cache_keys';

	public function get( string $cache_key ): ?array {
		$value = get_transient( $this->transient_name( $cache_key ) );

		return is_array( $value ) ? $value : null;
	}

	public function set( string $cache_key, array $payload ): void {
		$transient = $this->transient_name( $cache_key );

		set_transient( $transient, $payload, self::TTL_SECONDS );
		$this->remember_key( $cache_key );
	}

	public function clear_all(): void {
		foreach ( $this->get_known_keys() as $cache_key ) {
			delete_transient( $this->transient_name( $cache_key ) );
		}

		delete_option( self::INDEX_OPTION );
	}

	public function build_key( string $range, string $from_utc, string $to_utc ): string {
		return md5( wp_json_encode( [
			'range' => $range,
			'from' => $from_utc,
			'to' => $to_utc,
		] ) );
	}

	private function transient_name( string $cache_key ): string {
		return self::TRANSIENT_PREFIX . $cache_key;
	}

	/**
	 * @return string[]
	 */
	private function get_known_keys(): array {
		$keys = get_option( self::INDEX_OPTION, [] );

		return is_array( $keys ) ? array_values( array_filter( $keys, 'is_string' ) ) : [];
	}

	private function remember_key( string $cache_key ): void {
		$keys = $this->get_known_keys();

		if ( in_array( $cache_key, $keys, true ) ) {
			return;
		}

		$keys[] = $cache_key;
		update_option( self::INDEX_OPTION, $keys, false );
	}
}
