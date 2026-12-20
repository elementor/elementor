<?php

namespace Elementor\Modules\AtomicWidgets\Styles\CacheValidity;

use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}


class Cache_Validity_Item {
	const CACHE_KEY_PREFIX = 'elementor_atomic_cache_validity__';
	const RUNTIME_CACHE_GROUP = 'elementor_atomic_cache_validity';
	const AUTOLOAD_OFF = 'off';
	const INVALIDATION_ATTEMPTS = 2;

	private string $root;

	public function __construct( string $root ) {
		$this->root = $root;

		self::register_runtime_cache();
	}

	public static function forget_runtime_data( string $option ): void {
		if ( 0 !== strpos( $option, self::CACHE_KEY_PREFIX ) ) {
			return;
		}

		wp_cache_delete( substr( $option, strlen( self::CACHE_KEY_PREFIX ) ), self::RUNTIME_CACHE_GROUP );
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

	public function validate( array $keys, $meta = null, bool $should_defer_write = false ) {
		return $this->wrap_exception( function() use ( $keys, $meta, $should_defer_write ) {
			$entry = $this->get_stored_entry();
			$data = $this->apply_validation( $entry['data'], $keys, $meta );

			if ( $data === $entry['data'] ) {
				return;
			}

			$this->set_stored_entry( $data, $entry['base'] );

			if ( ! $should_defer_write ) {
				$this->write_pending_data();
			}
		} );
	}

	public function invalidate( array $keys ) {
		return $this->wrap_exception( function() use ( $keys ) {
			if ( empty( $keys ) ) {
				$this->delete_stored_data();

				return;
			}

			for ( $attempt = 0; $attempt < self::INVALIDATION_ATTEMPTS; $attempt++ ) {
				if ( $this->try_invalidate( $keys ) ) {
					return;
				}
			}

			// A concurrent write keeps winning; dropping the whole root is the only way not to lose the invalidation.
			$this->delete_stored_data();
		} );
	}

	/**
	 * Writes the in-request tree only if the stored option still matches the tree it was based on,
	 * so a concurrent invalidation is never overwritten. On conflict the in-request changes are dropped.
	 */
	public function write_pending_data(): bool {
		$found = false;
		$entry = wp_cache_get( $this->root, self::RUNTIME_CACHE_GROUP, false, $found );

		if ( ! $found || $entry['data'] === $entry['base'] ) {
			return true;
		}

		$is_written = null === $entry['base']
			? $this->insert_option( $entry['data'] )
			: $this->update_option_if_unchanged( $entry['base'], $entry['data'] );

		$this->forget_option_cache();

		if ( ! $is_written ) {
			wp_cache_delete( $this->root, self::RUNTIME_CACHE_GROUP );

			return false;
		}

		$this->set_stored_entry( $entry['data'], $entry['data'] );

		return true;
	}

	private function try_invalidate( array $keys ): bool {
		$entry = $this->get_stored_entry();
		$data = $this->apply_invalidation( $entry['data'], $keys );

		if ( $data === $entry['data'] ) {
			return true;
		}

		$this->set_stored_entry( $data, $entry['base'] );

		return $this->write_pending_data();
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
			// node doesn't exist - no need to do anything
			return $data;
		}

		if ( count( $parent['children'] ) === 1 ) {
			// if the invalidated node is the parent's only child - normalize the data
			return $this->get_normalized_data( $data, $keys, $last_key );
		}

		unset( $parent['children'][ $last_key ] );

		return $data;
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

			if ( ! is_array( $current ) || ! isset( $current['children'][ $key ] ) ) {
				$missing_node = null;

				return $missing_node;
			}

			$current = &$current['children'][ $key ];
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
	 * `data` is the tree as seen by this request, `base` is the stored tree it was built on (null when no option exists).
	 *
	 * @return array{data: array, base: array | null}
	 */
	private function get_stored_entry(): array {
		$found = false;
		$entry = wp_cache_get( $this->root, self::RUNTIME_CACHE_GROUP, false, $found );

		if ( $found ) {
			return $entry;
		}

		$stored = get_option( $this->get_option_name(), null );

		$entry = [
			'data' => $stored ?? [ 'state' => false ],
			'base' => $stored,
		];

		wp_cache_set( $this->root, $entry, self::RUNTIME_CACHE_GROUP );

		return $entry;
	}

	private function set_stored_entry( array $data, ?array $base ): void {
		wp_cache_set(
			$this->root,
			[
				'data' => $data,
				'base' => $base,
			],
			self::RUNTIME_CACHE_GROUP
		);
	}

	private function insert_option( array $data ): bool {
		global $wpdb;

		// INSERT IGNORE instead of add_option(), which upserts and would overwrite a row created concurrently.
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.DirectQuery
		$inserted_rows = $wpdb->query( $wpdb->prepare(
			"INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, %s)",
			$this->get_option_name(),
			maybe_serialize( $data ),
			self::AUTOLOAD_OFF
		) );

		return 1 === $inserted_rows;
	}

	private function update_option_if_unchanged( array $base, array $data ): bool {
		global $wpdb;

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.DirectQuery
		$stored_value = $wpdb->get_var( $wpdb->prepare(
			"SELECT option_value FROM {$wpdb->options} WHERE option_name = %s",
			$this->get_option_name()
		) );

		if ( null === $stored_value || maybe_unserialize( $stored_value ) !== $base ) {
			return false;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.DirectQuery
		$updated_rows = $wpdb->query( $wpdb->prepare(
			"UPDATE {$wpdb->options} SET option_value = %s WHERE option_name = %s AND option_value = BINARY %s",
			maybe_serialize( $data ),
			$this->get_option_name(),
			$stored_value
		) );

		return 1 === $updated_rows;
	}

	private function forget_option_cache(): void {
		$option = $this->get_option_name();

		wp_cache_delete( $option, 'options' );

		$notoptions = wp_cache_get( 'notoptions', 'options' );

		if ( is_array( $notoptions ) && isset( $notoptions[ $option ] ) ) {
			unset( $notoptions[ $option ] );
			wp_cache_set( 'notoptions', $notoptions, 'options' );
		}
	}

	private function delete_stored_data() {
		delete_option( $this->get_option_name() );

		wp_cache_delete( $this->root, self::RUNTIME_CACHE_GROUP );
	}

	private function get_option_name(): string {
		return self::CACHE_KEY_PREFIX . $this->root;
	}

	private function wrap_exception( callable $callback ) {
		try {
			return $callback();
		} catch ( \Exception $e ) {
			$this->delete_stored_data();
		}
	}
}
