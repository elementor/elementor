<?php

namespace Elementor\Modules\AtomicWidgets\Styles\CacheValidity;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Cache_Validity_Batch {
	const BATCH_CACHE_GROUP = 'elementor_atomic_cache_validity_batch';
	const DEPTH_KEY = 'depth';
	const DIRTY_KEY = 'dirty';
	const FATAL_ERROR_TYPES = [
		E_ERROR,
		E_PARSE,
		E_CORE_ERROR,
		E_COMPILE_ERROR,
		E_USER_ERROR,
	];

	public static function is_active(): bool {
		return self::get_depth() > 0;
	}

	public static function begin(): void {
		self::register_hooks();

		wp_cache_set( self::DEPTH_KEY, self::get_depth() + 1, self::BATCH_CACHE_GROUP );
	}

	public static function end(): void {
		$depth = self::get_depth();

		if ( $depth <= 1 ) {
			wp_cache_delete( self::DEPTH_KEY, self::BATCH_CACHE_GROUP );
			self::flush();

			return;
		}

		wp_cache_set( self::DEPTH_KEY, $depth - 1, self::BATCH_CACHE_GROUP );
	}

	public static function flush(): void {
		$dirty = self::get_dirty();

		if ( empty( $dirty ) ) {
			return;
		}

		wp_cache_delete( self::DIRTY_KEY, self::BATCH_CACHE_GROUP );

		foreach ( $dirty as $root => $entry ) {
			( new Cache_Validity_Item( (string) $root ) )->flush_pending( $entry );
		}
	}

	public static function flush_on_shutdown(): void {
		if ( self::is_fatal_error() ) {
			wp_cache_delete( self::DEPTH_KEY, self::BATCH_CACHE_GROUP );
			wp_cache_delete( self::DIRTY_KEY, self::BATCH_CACHE_GROUP );

			return;
		}

		wp_cache_delete( self::DEPTH_KEY, self::BATCH_CACHE_GROUP );

		self::flush();
	}

	public static function record_validation( string $root, array $baseline, bool $baseline_existed, array $keys, $meta ): void {
		$dirty = self::get_dirty();

		if ( ! isset( $dirty[ $root ] ) ) {
			$dirty[ $root ] = [
				'baseline' => $baseline,
				'baseline_existed' => $baseline_existed,
				'mutations' => [],
			];
		}

		$dirty[ $root ]['mutations'][ self::make_path_key( $keys ) ] = [
			'keys' => $keys,
			'meta' => $meta,
		];

		self::set_dirty( $dirty );
	}

	public static function has_pending( string $root ): bool {
		$dirty = self::get_dirty();

		return ! empty( $dirty[ $root ]['mutations'] );
	}

	public static function prune_pending( string $root, array $prefix ): array {
		$dirty = self::get_dirty();

		if ( empty( $dirty[ $root ]['mutations'] ) ) {
			return [];
		}

		$remaining = [];

		foreach ( $dirty[ $root ]['mutations'] as $path_key => $mutation ) {
			if ( ! self::is_path_prefix( $prefix, $mutation['keys'] ) ) {
				$remaining[ $path_key ] = $mutation;
			}
		}

		$dirty[ $root ]['mutations'] = $remaining;
		self::set_dirty( $dirty );

		return $remaining;
	}

	public static function update_baseline( string $root, array $baseline, bool $baseline_existed ): void {
		$dirty = self::get_dirty();

		if ( ! isset( $dirty[ $root ] ) ) {
			return;
		}

		$dirty[ $root ]['baseline'] = $baseline;
		$dirty[ $root ]['baseline_existed'] = $baseline_existed;

		self::set_dirty( $dirty );
	}

	public static function clear_root( string $root ): void {
		$dirty = self::get_dirty();

		if ( ! isset( $dirty[ $root ] ) ) {
			return;
		}

		unset( $dirty[ $root ] );
		self::set_dirty( $dirty );
	}

	private static function register_hooks(): void {
		$flush_on_shutdown = [ self::class, 'flush_on_shutdown' ];

		if ( has_action( 'shutdown', $flush_on_shutdown ) ) {
			return;
		}

		wp_cache_add_non_persistent_groups( [ self::BATCH_CACHE_GROUP ] );

		add_action( 'shutdown', $flush_on_shutdown );
	}

	private static function get_depth(): int {
		$depth = wp_cache_get( self::DEPTH_KEY, self::BATCH_CACHE_GROUP );

		return is_int( $depth ) ? $depth : 0;
	}

	private static function get_dirty(): array {
		$dirty = wp_cache_get( self::DIRTY_KEY, self::BATCH_CACHE_GROUP );

		return is_array( $dirty ) ? $dirty : [];
	}

	private static function set_dirty( array $dirty ): void {
		if ( empty( $dirty ) ) {
			wp_cache_delete( self::DIRTY_KEY, self::BATCH_CACHE_GROUP );

			return;
		}

		wp_cache_set( self::DIRTY_KEY, $dirty, self::BATCH_CACHE_GROUP );
	}

	private static function make_path_key( array $keys ): string {
		$normalized = array_map( 'strval', $keys );

		return (string) wp_json_encode( $normalized );
	}

	private static function is_path_prefix( array $prefix, array $path ): bool {
		if ( count( $prefix ) > count( $path ) ) {
			return false;
		}

		foreach ( $prefix as $index => $segment ) {
			if ( (string) $segment !== (string) $path[ $index ] ) {
				return false;
			}
		}

		return true;
	}

	private static function is_fatal_error(): bool {
		$error = error_get_last();

		if ( ! is_array( $error ) ) {
			return false;
		}

		return in_array( $error['type'] ?? 0, self::FATAL_ERROR_TYPES, true );
	}
}
