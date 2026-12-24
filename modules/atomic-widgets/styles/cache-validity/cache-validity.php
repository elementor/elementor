<?php

namespace Elementor\Modules\AtomicWidgets\Styles\CacheValidity;

use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity_Item;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}


class Cache_Validity {
	private static bool $is_deferring_writes = false;

	private static array $roots_with_deferred_writes = [];

	/**
	 * @param array<string> $keys
	 * @return bool
	 */
	public function is_valid( $keys ): bool {
		$root = array_shift( $keys );
		$cache_item = new Cache_Validity_Item( $root );

		$item = $cache_item->get( $keys );

		if ( ! $item ) {
			return false;
		}

		return $item['state'] ?? false;
	}

	/**
	 * @param array<string> $keys
	 * @return mixed | null
	 */
	public function get_meta( array $keys ) {
		$root = array_shift( $keys );
		$cache_item = new Cache_Validity_Item( $root );

		$item = $cache_item->get( $keys );

		if ( ! $item || is_bool( $item ) ) {
			return null;
		}

		return $item['meta'] ?? null;
	}

	/**
	 * @param array<string> $keys
	 * @param mixed | null  $meta
	 * @return void
	 */
	public function validate( $keys, $meta = null ): void {
		$root = array_shift( $keys );
		$cache_item = new Cache_Validity_Item( $root );

		$cache_item->validate( $keys, $meta, self::$is_deferring_writes );

		if ( self::$is_deferring_writes ) {
			self::$roots_with_deferred_writes[ $root ] = true;
		}
	}

	/**
	 * Validations made inside the callback are written once per root when it returns.
	 * Invalidations are still written immediately.
	 */
	public function defer_writes( callable $callback ): void {
		if ( self::$is_deferring_writes ) {
			$callback();

			return;
		}

		self::$is_deferring_writes = true;

		try {
			$callback();
		} finally {
			self::$is_deferring_writes = false;
			$this->write_deferred();
		}
	}

	private function write_deferred(): void {
		$roots = array_keys( self::$roots_with_deferred_writes );
		self::$roots_with_deferred_writes = [];

		foreach ( $roots as $root ) {
			( new Cache_Validity_Item( (string) $root ) )->write_pending_data();
		}
	}

	/**
	 * @param array<string> $keys
	 * @return void
	 */
	public function invalidate( array $keys ): void {
		$root = array_shift( $keys );
		$cache_item = new Cache_Validity_Item( $root );

		$cache_item->invalidate( $keys );
	}

	/**
	 * @param array<string> $keys
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | null
	 */
	public function get_node( array $keys ): ?array {
		$root = array_shift( $keys );
		$cache_item = new Cache_Validity_Item( $root );

		return $cache_item->get( $keys );
	}
}
