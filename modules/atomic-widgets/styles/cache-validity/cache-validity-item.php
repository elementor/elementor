<?php

namespace Elementor\Modules\AtomicWidgets\Styles\CacheValidity;

use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}


class Cache_Validity_Item {
	const CACHE_KEY_PREFIX = 'elementor_atomic_cache_validity__';
	const RUNTIME_CACHE_GROUP = 'elementor_atomic_cache_validity';

	private static array $internal_write_options = [];

	private string $root;

	public function __construct( string $root ) {
		$this->root = $root;

		self::register_runtime_cache();
	}

	public static function forget_runtime_data( string $option ): void {
		if ( isset( self::$internal_write_options[ $option ] ) || 0 !== strpos( $option, self::CACHE_KEY_PREFIX ) ) {
			return;
		}

		$root = substr( $option, strlen( self::CACHE_KEY_PREFIX ) );

		wp_cache_delete( $root, self::RUNTIME_CACHE_GROUP );

		if ( 'deleted_option' === current_action() ) {
			Cache_Validity_Batch::clear_root( $root );
		}
	}

	/**
	 * `get_option()` unserializes non-autoloaded options on every call, so the decoded tree is kept
	 * per request, and dropped whenever the option is changed from outside this class.
	 */
	private static function register_runtime_cache(): void {
		$forget_runtime_data = [ self::class, 'forget_runtime_data' ];

		if ( has_action( 'updated_option', $forget_runtime_data ) ) {
			return;
		}

		// Keep the decoded tree out of persistent object caches (Redis/Memcached): they would serialize it again
		// on every read, and could serve a stale tree across requests when the option changes without option hooks.
		wp_cache_add_non_persistent_groups( [ self::RUNTIME_CACHE_GROUP ] );

		add_action( 'added_option', $forget_runtime_data );
		add_action( 'updated_option', $forget_runtime_data );
		add_action( 'deleted_option', $forget_runtime_data );
	}

	public function get( array $keys ): ?array {
		return $this->wrap_exception( function() use ( $keys ) {
			$data = $this->get_stored_data();

			$node = $this->get_node( $data, $keys );

			if ( null === $node ) {
				return null;
			}

			return is_bool( $node ) ? [ 'state' => $node ] : $node;
		} );
	}

	public function validate( array $keys, $meta = null ) {
		return $this->wrap_exception( function() use ( $keys, $meta ) {
			$entry = $this->get_stored_entry();
			$updated = $this->apply_validation( $entry['data'], $keys, $meta );

			if ( $entry['exists'] && $updated === $entry['data'] ) {
				return;
			}

			if ( Cache_Validity_Batch::is_active() ) {
				Cache_Validity_Batch::record_validation(
					$this->root,
					$entry['data'],
					$entry['exists'],
					$keys,
					$meta
				);

				$this->set_runtime_entry( $updated, true );

				return;
			}

			$this->write_stored_data( $updated );
		} );
	}

	public function invalidate( array $keys ) {
		return $this->wrap_exception( function() use ( $keys ) {
			if ( empty( $keys ) ) {
				Cache_Validity_Batch::clear_root( $this->root );
				$this->delete_stored_data();

				return;
			}

			if ( Cache_Validity_Batch::has_pending( $this->root ) ) {
				$this->invalidate_with_pending_batch( $keys );

				return;
			}

			$data = $this->get_stored_data();
			$updated = $this->apply_invalidation( $data, $keys );

			if ( $updated === $data ) {
				return;
			}

			$this->write_stored_data( $updated );
		} );
	}

	public function flush_pending( array $dirty_entry ): void {
		$this->wrap_exception( function() use ( $dirty_entry ) {
			$mutations = $dirty_entry['mutations'];

			if ( empty( $mutations ) ) {
				return;
			}

			$fresh = $this->read_fresh_option_entry();
			$baseline = $dirty_entry['baseline'];
			$baseline_existed = $dirty_entry['baseline_existed'];

			if ( $baseline_existed && ! $fresh['exists'] ) {
				wp_cache_delete( $this->root, self::RUNTIME_CACHE_GROUP );

				return;
			}

			$merged = $fresh['data'];
			$applied = false;

			foreach ( $mutations as $mutation ) {
				if ( $this->has_concurrent_conflict( $baseline, $fresh['data'], $mutation['keys'] ) ) {
					continue;
				}

				$merged = $this->apply_validation( $merged, $mutation['keys'], $mutation['meta'] );
				$applied = true;
			}

			if ( ! $applied || ( $fresh['exists'] && $merged === $fresh['data'] ) ) {
				$this->sync_runtime_entry( $fresh );

				return;
			}

			$this->write_stored_data( $merged );
		} );
	}

	private function invalidate_with_pending_batch( array $keys ): void {
		$runtime_before = $this->get_stored_data();
		$remaining = Cache_Validity_Batch::prune_pending( $this->root, $keys );

		$fresh = $this->read_fresh_option_entry();
		$updated_db = $this->apply_invalidation( $fresh['data'], $keys );

		if ( $fresh['exists'] && $updated_db !== $fresh['data'] ) {
			$this->write_stored_data( $updated_db );
			$fresh = [
				'data' => $updated_db,
				'exists' => true,
			];
		}

		if ( empty( $remaining ) ) {
			Cache_Validity_Batch::clear_root( $this->root );
			$this->sync_runtime_entry( $fresh );

			return;
		}

		Cache_Validity_Batch::update_baseline( $this->root, $fresh['data'], $fresh['exists'] );

		$runtime = $this->apply_invalidation( $runtime_before, $keys );
		$this->set_runtime_entry( $runtime, true );
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} $data
	 * @param array<string>                                                                           $keys
	 * @param mixed | null                                                                            $meta
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>}
	 */
	private function apply_validation( array $data, array $keys, $meta = null ): array {
		if ( empty( $keys ) ) {
			$data['state'] = true;
			$data['meta'] = $meta;

			return $data;
		}

		$data = $this->ensure_path( $data, $keys );

		$last_key = array_pop( $keys );

		// parent is guaranteed to be an array as we send the full $keys array to ensure_path
		$parent = &$this->get_node( $data, $keys );

		$old_node = &$parent['children'][ $last_key ];

		$has_children = is_array( $old_node ) && ! empty( $old_node['children'] );

		if ( null === $meta && ! $has_children ) {
			$parent['children'][ $last_key ] = true;

			return $data;
		}

		$new_node = [
			'state' => true,
		];

		if ( $has_children ) {
			$new_node['children'] = $old_node['children'];
		}

		if ( null !== $meta ) {
			$new_node['meta'] = $meta;
		}

		$parent['children'][ $last_key ] = $new_node;

		return $data;
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} $data
	 * @param array<string>                                                                           $keys
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>}
	 */
	private function apply_invalidation( array $data, array $keys ): array {
		$last_key = array_pop( $keys );
		$parent = &$this->get_node( $data, $keys );

		if ( ! is_array( $parent ) || ! isset( $parent['children'][ $last_key ] ) ) {
			return $data;
		}

		if ( count( $parent['children'] ) === 1 ) {
			return $this->get_normalized_data( $data, $keys, $last_key );
		}

		unset( $parent['children'][ $last_key ] );

		return $data;
	}

	private function has_concurrent_conflict( array $baseline, array $fresh, array $keys ): bool {
		$prefix = [];

		if ( $this->has_node_conflict( $baseline, $fresh, $prefix ) ) {
			return true;
		}

		foreach ( $keys as $key ) {
			$prefix[] = $key;

			if ( $this->has_node_conflict( $baseline, $fresh, $prefix ) ) {
				return true;
			}
		}

		return false;
	}

	private function has_node_conflict( array $baseline, array $fresh, array $path ): bool {
		$baseline_node = $this->find_node( $baseline, $path );
		$fresh_node = $this->find_node( $fresh, $path );

		if ( null === $baseline_node && null === $fresh_node ) {
			return false;
		}

		if ( null !== $baseline_node && null === $fresh_node ) {
			return true;
		}

		if ( null === $baseline_node && null !== $fresh_node ) {
			return ! $this->is_placeholder_node( $fresh_node );
		}

		return $this->get_node_own_signature( $baseline_node ) !== $this->get_node_own_signature( $fresh_node );
	}

	private function find_node( array $data, array $keys ) {
		$current = $data;

		foreach ( $keys as $key ) {
			if ( ! is_array( $current ) || ! isset( $current['children'][ $key ] ) ) {
				return null;
			}

			$current = $current['children'][ $key ];
		}

		return $current;
	}

	private function is_placeholder_node( $node ): bool {
		if ( ! is_array( $node ) ) {
			return false;
		}

		return empty( $node['state'] ) && null === ( $node['meta'] ?? null );
	}

	private function get_node_own_signature( $node ): array {
		if ( is_bool( $node ) ) {
			return [
				'state' => $node,
				'meta' => null,
			];
		}

		return [
			'state' => (bool) ( $node['state'] ?? false ),
			'meta' => $node['meta'] ?? null,
		];
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} $data
	 * @param array<string>                                                                           $keys
	 * @param string                                                                                  $last_key
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>}
	 */
	private function get_normalized_data( array $data, array $keys, string $last_key ) {
		$obsolete_root_params = &$this->find_empty_parents_path_root( $data, $keys, $last_key );
		$parent = &$this->get_node( $data, $keys );

		if ( $obsolete_root_params['node'] && $obsolete_root_params['key'] ) {
			unset( $obsolete_root_params['node']['children'][ $obsolete_root_params['key'] ] );

			return $data;
		}

		if ( $obsolete_root_params['node'] ) {
			unset( $data['children'] );

			return $data;
		}

		if ( $parent ) {
			unset( $parent['children'][ $last_key ] );
		}

		return $data;
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | boolean $data
	 * @param array<string>                                                                                     $keys
	 * @return array{key: string | null, node: array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | null}
	 */
	private function &find_empty_parents_path_root( array &$data, array $keys ) {
		$root_node = [
			'key' => null,
			'node' => null,
		];

		$current = &$data;
		$parent = &$current;

		while ( ! empty( $keys ) ) {
			$key = array_shift( $keys );
			$parent = &$current;
			$current = &$current['children'][ $key ];

			if ( $this->is_empty_parent( $current ) && empty( $root_node['node'] ) ) {
				$root_node = [
					'key' => $key,
					'node' => &$parent,
				];
			} elseif ( is_array( $current ) && ! $this->is_empty_parent( $current ) ) {
				$root_node = [
					'key' => null,
					'node' => null,
				];
			}
		}

		return $root_node;
	}

	/**
	 * Retrieves the stored tree, guaranteed to have a path representation based on $keys
	 *
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | boolean $data
	 * @param array<string>                                                                                     $keys
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>}
	 */
	private function ensure_path( array $data, array $keys ): ?array {
		$current = &$data;

		while ( ! empty( $keys ) ) {
			$key = array_shift( $keys );

			if ( is_bool( $current ) ) {
				$current = [ 'state' => $current ];
			}

			if ( ! isset( $current['children'] ) ) {
				$current['children'] = [];
			}

			if ( ! isset( $current['children'][ $key ] ) ) {
				$current['children'][ $key ] = [ 'state' => false ];
			}

			$current = &$current['children'][ $key ];
		}

		return $data;
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | boolean $data
	 * @param array<string>                                                                                     $keys
	 * @return array<array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} | boolean | null> | null | boolean
	 */
	private function &get_node( array &$data, array $keys ) {
		$current = &$data;

		while ( ! empty( $keys ) ) {
			$key = array_shift( $keys );

			if ( is_array( $current ) && isset( $current['children'][ $key ] ) ) {
				$current = &$current['children'][ $key ];
			} else {
				$null = null;

				return $null;
			}
		}

		return $current;
	}

	private function is_empty_parent( $data ): bool {
		if ( ! is_array( $data ) ) {
			return false;
		}

		return ( ! isset( $data['children'] ) || 1 === count( $data['children'] ) ) && ! $data['state'];
	}

	/**
	 * @return array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>}
	 */
	private function get_stored_data() {
		return $this->get_stored_entry()['data'];
	}

	/**
	 * @return array{data: array, exists: bool}
	 */
	private function get_stored_entry(): array {
		$found = false;
		$entry = wp_cache_get( $this->root, self::RUNTIME_CACHE_GROUP, false, $found );

		if ( $found && is_array( $entry ) && array_key_exists( 'data', $entry ) ) {
			return $entry;
		}

		$entry = $this->read_option_entry();

		wp_cache_set( $this->root, $entry, self::RUNTIME_CACHE_GROUP );

		return $entry;
	}

	/**
	 * @return array{data: array, exists: bool}
	 */
	private function read_option_entry(): array {
		$raw = get_option( self::CACHE_KEY_PREFIX . $this->root, false );

		if ( false === $raw ) {
			return [
				'data' => [ 'state' => false ],
				'exists' => false,
			];
		}

		return [
			'data' => is_array( $raw ) ? $raw : [ 'state' => false ],
			'exists' => true,
		];
	}

	/**
	 * Bypasses WordPress's options cache so the merge sees concurrent writes from other requests
	 * and refreshes the cache before `update_option()` compares against the stored value.
	 *
	 * @return array{data: array, exists: bool}
	 */
	private function read_fresh_option_entry(): array {
		$option = self::CACHE_KEY_PREFIX . $this->root;

		wp_cache_delete( $option, 'options' );

		$notoptions = wp_cache_get( 'notoptions', 'options' );

		if ( is_array( $notoptions ) && isset( $notoptions[ $option ] ) ) {
			unset( $notoptions[ $option ] );
			wp_cache_set( 'notoptions', $notoptions, 'options' );
		}

		$alloptions = wp_cache_get( 'alloptions', 'options' );

		if ( is_array( $alloptions ) && isset( $alloptions[ $option ] ) ) {
			unset( $alloptions[ $option ] );
			wp_cache_set( 'alloptions', $alloptions, 'options' );
		}

		return $this->read_option_entry();
	}

	private function set_runtime_entry( array $data, bool $exists ): void {
		wp_cache_set(
			$this->root,
			[
				'data' => $data,
				'exists' => $exists,
			],
			self::RUNTIME_CACHE_GROUP
		);
	}

	private function sync_runtime_entry( array $entry ): void {
		if ( $entry['exists'] ) {
			$this->set_runtime_entry( $entry['data'], true );

			return;
		}

		wp_cache_delete( $this->root, self::RUNTIME_CACHE_GROUP );
	}

	/**
	 * @param array{state: boolean, meta: array<string, mixed> | null, children: array<string, self>} $data
	 */
	private function write_stored_data( array $data ): void {
		$option = self::CACHE_KEY_PREFIX . $this->root;
		self::$internal_write_options[ $option ] = true;

		try {
			// setting autoload with false to avoid unnecessary memory usage
			update_option( $option, $data, false );
			$this->set_runtime_entry( $data, true );
		} finally {
			unset( self::$internal_write_options[ $option ] );
		}
	}

	private function delete_stored_data(): void {
		$option = self::CACHE_KEY_PREFIX . $this->root;
		self::$internal_write_options[ $option ] = true;

		try {
			delete_option( $option );
			wp_cache_delete( $this->root, self::RUNTIME_CACHE_GROUP );
		} finally {
			unset( self::$internal_write_options[ $option ] );
		}
	}

	private function wrap_exception( callable $callback ) {
		try {
			return $callback();
		} catch ( \Exception $e ) {
			$this->delete_stored_data();
		}
	}
}
