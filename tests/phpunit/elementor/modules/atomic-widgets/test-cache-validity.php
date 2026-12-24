<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Styles;

use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity_Item;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

const ROOT_KEY = 'test';

class Test_Cache_Validity extends Elementor_Test_Base {
	const SECOND_ROOT_KEY = ROOT_KEY . '_second';

	private array $option_writes = [];

	public function tear_down() {
		parent::tear_down();

		// Clear any cached data from previous tests to ensure test isolation
		$this->clear_cache_validity_options();
	}

	/**
	 * Clear all WordPress options used by Cache_Validity class.
	 */
	private function clear_cache_validity_options(): void {
		delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );
		delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . self::SECOND_ROOT_KEY );
	}

	private function track_option_writes( string $root ): void {
		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . $root;
		$this->option_writes[ $root ] = 0;

		add_filter( 'query', function ( $query ) use ( $root, $option ) {
			$is_write = preg_match( '/^\s*(INSERT|UPDATE)\b/i', $query );

			if ( $is_write && false !== strpos( $query, "'" . $option . "'" ) ) {
				++$this->option_writes[ $root ];
			}

			return $query;
		} );
	}

	private function get_stored_tree( string $root = ROOT_KEY ): ?array {
		global $wpdb;

		$value = $wpdb->get_var( $wpdb->prepare(
			"SELECT option_value FROM {$wpdb->options} WHERE option_name = %s",
			Cache_Validity_Item::CACHE_KEY_PREFIX . $root
		) );

		return null === $value ? null : maybe_unserialize( $value );
	}

	private function replace_stored_tree_concurrently( array $tree ): void {
		global $wpdb;

		$wpdb->update(
			$wpdb->options,
			[ 'option_value' => maybe_serialize( $tree ) ],
			[ 'option_name' => Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY ]
		);
	}

	public function test_validation_on_root_key() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Cache state should be false if not defined.'
		);

		// Act.
		$cache_validity->validate( [ ROOT_KEY ] );

		// Assert.
		$this->assertTrue(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Cache state should be true after validation.'
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY ] );

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Cache state should be false after invalidation.'
		);
	}

	public function test_non_existing_items_are_invalid() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ 'non-existing' ] ),
			'Cache state should be false for non-existing items.'
		);
	}

	public function test_validation_on_nested_keys() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Cache state should be false if not defined.'
		);

		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'nested' ] ),
			'Cache state should be false if not defined.'
		);

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'nested' ] );

		// Assert.
		$this->assertTrue(
			$cache_validity->is_valid( [ ROOT_KEY, 'nested' ] ),
			'Cache state should be true after validation.'
		);
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Root cache state should remain false as long as it was not validated.'
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested' ] );

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'nested' ] ),
			'Cache state should be false after invalidation.'
		);
	}

	public function test_invalidation_root_should_invalidate_nested_items() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY ] );
		$cache_validity->validate( [ ROOT_KEY, 'depth1_1' ] );
		$cache_validity->validate( [ ROOT_KEY, 'depth1_1', 'depth2_1' ] );
		$cache_validity->validate( [ ROOT_KEY, 'depth1_1', 'depth2_2' ] );
		$cache_validity->validate( [ ROOT_KEY, 'depth1_2' ] );
		$cache_validity->validate( [ ROOT_KEY, 'depth1_2', 'depth2_1' ] );

		$cache_validity->invalidate( [ ROOT_KEY, 'depth1_1' ] );

		// Assert.
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'depth1_1', 'depth2_1' ] ),
			'Nested items should be invalidated too.'
		);
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'depth1_1', 'depth2_2' ] ),
			'Nested items should be invalidated too.'
		);
		$this->assertTrue(
			$cache_validity->is_valid( [ ROOT_KEY, 'depth1_2' ] ),
			'Other nested items should remain valid.'
		);
		$this->assertTrue(
			$cache_validity->is_valid( [ ROOT_KEY, 'depth1_2', 'depth2_1' ] ),
			'Other nested items should remain valid.'
		);
	}

	public function test_meta_data_is_stored_and_cleaned_responsively() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		$this->assertNull(
			$cache_validity->get_meta( [ ROOT_KEY ] ),
			'Meta data should be null if not set.'
		);

		// Act.
		$cache_validity->validate( [ ROOT_KEY ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested' ], [ 'foo' => 'bar' ] );

		// Assert.
		$this->assertEquals(
			$cache_validity->get_meta( [ ROOT_KEY ] ),
			[ 'foo' => 'bar' ],
			'Meta data should be stored for root key.'
		);
		$this->assertEquals(
			$cache_validity->get_meta( [ ROOT_KEY, 'nested' ] ),
			[ 'foo' => 'bar' ],
			'Meta data should be stored for nested key.'
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested' ] );

		// Assert.
		$this->assertEquals(
			$cache_validity->get_meta( [ ROOT_KEY ] ),
			[ 'foo' => 'bar' ],
			'Meta data should remain stored for root key.'
		);
		$this->assertNull(
			$cache_validity->get_meta( [ ROOT_KEY, 'nested' ] ),
			'Meta data should be cleaned for nested key.'
		);
	}

	public function test_meta_data_is_stored_and_cleaned_responsively_for_nested_keys() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'nested' ], [ 'foo' => 'bar' ] );

		// Assert.
		$this->assertEquals(
			$cache_validity->get_meta( [ ROOT_KEY, 'nested' ] ),
			[ 'foo' => 'bar' ],
			'Meta data should be stored.'
		);

		$this->assertNull(
			$cache_validity->get_meta( [ ROOT_KEY ] ),
			'Meta data should be empty.'
		);
	}

	public function test_clear_method() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested' ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2' ], [ 'foo' => 'bar' ] );

		$cache_validity->invalidate( [ ROOT_KEY, 'nested' ] );

		// Assert.
		$this->assertTrue(
			$cache_validity->is_valid( [ ROOT_KEY ] ),
			'Cache state should be true after clearing.'
		);
		$this->assertEquals(
			$cache_validity->get_meta( [ ROOT_KEY ] ),
			[ 'foo' => 'bar' ],
			'Meta data should be stored.'
		);
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'nested' ] ),
			'Cache state should be false after clearing.'
		);
		$this->assertFalse(
			$cache_validity->is_valid( [ ROOT_KEY, 'nested', 'nested-2' ] ),
			'Cache state of children should be false too.'
		);
		$this->assertNull(
			$cache_validity->get_meta( [ ROOT_KEY, 'nested' ] ),
			'Meta data should be empty after clearing.'
		);
		$this->assertNull(
			$cache_validity->get_meta( [ ROOT_KEY, 'nested', 'nested-2' ] ),
			'Meta data of children should be empty too.'
		);
	}

	public function test_stored_data() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => true,
				'meta' => null,
			],
			$stored_data,
		);
	}

	public function test_stored_data_with_meta() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY ], [ 'foo' => 'bar' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => true,
				'meta' => [ 'foo' => 'bar' ],
			],
			$stored_data,
		);
	}

	public function test_stored_data_with_nested_keys() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => false,
				'children' => [
					'nested' => [
						'state' => false,
						'children' => [
							'nested-2' => true,
						],
					],
				],
			],
			$stored_data,
		);

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2' ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-3' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => false,
				'children' => [
					'nested' => [
						'state' => false,
						'children' => [
							'nested-2' => [
								'state' => true,
								'meta' => [ 'foo' => 'bar' ],
							],
							'nested-3' => true,
						],
					],
				],
			],
			$stored_data,
			'Should store the most minimal data.'
		);
	}

	public function test_stored_data_after_invalidation() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		$cache_validity->validate( [ ROOT_KEY ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested' ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2' ], [ 'foo' => 'bar' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-3' ] );

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested', 'nested-2' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => true,
				'meta' => [ 'foo' => 'bar' ],
				'children' => [
					'nested' => [
						'state' => true,
						'meta' => [ 'foo' => 'bar' ],
						'children' => [
							'nested-3' => true,
						],
					],
				],
			],
			$stored_data,
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, null );

		$this->assertEquals(
			[
				'state' => true,
				'children' => [],
				'meta' => [ 'foo' => 'bar' ],
			],
			$stored_data,
		);
	}

	public function test_placeholder_nodes_are_removed_after_invalidation() {
		// Arrange.
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-1', 'empty-1', 'empty-2', 'nested-1-1' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2', 'empty-3', 'empty-4', 'nested-2-1', 'nested-2-1-1' ] );
		$cache_validity->validate( [ ROOT_KEY, 'nested', 'nested-2', 'empty-3', 'empty-4', 'nested-2-1', 'nested-2-1-2' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => false,
				'children' => [
					'nested' => [
						'state' => false,
						'children' => [
							'nested-1' => [
								'state' => false,
								'children' => [
									'empty-1' => [
										'state' => false,
										'children' => [
											'empty-2' => [
												'state' => false,
												'children' => [
													'nested-1-1' => true,
												],
											],
										],
									],
								],
							],
							'nested-2' => [
								'state' => false,
								'children' => [
									'empty-3' => [
										'state' => false,
										'children' => [
											'empty-4' => [
												'state' => false,
												'children' => [
													'nested-2-1' => [
														'state' => false,
														'children' => [
															'nested-2-1-1' => true,
															'nested-2-1-2' => true,
														],
													],
												],
											],
										],
									],
								],
							],
						],
					],
				],
			],
			$stored_data,
			'Stored data should include all required placeholders'
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested', 'nested-1', 'empty-1', 'empty-2', 'nested-1-1' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => false,
				'children' => [
					'nested' => [
						'state' => false,
						'children' => [
							'nested-2' => [
								'state' => false,
								'children' => [
									'empty-3' => [
										'state' => false,
										'children' => [
											'empty-4' => [
												'state' => false,
												'children' => [
													'nested-2-1' => [
														'state' => false,
														'children' => [
															'nested-2-1-1' => true,
															'nested-2-1-2' => true,
														],
													],
												],
											],
										],
									],
								],
							],
						],
					],
				],
			],
			$stored_data,
			'Should remove the whole path of placeholder nodes'
		);

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'nested', 'nested-2', 'empty-3', 'empty-4' ] );

		// Assert.
		$stored_data = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		$this->assertEquals(
			[
				'state' => false,
				'children' => [],
			],
			$stored_data,
		);
	}

	public function test_is_valid__reads_the_stored_option_once_per_request() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ] );

		wp_cache_flush();

		$option_reads = 0;
		add_filter( 'option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, function ( $value ) use ( &$option_reads ) {
			++$option_reads;

			return $value;
		} );

		// Act.
		$cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] );
		$cache_validity->get_meta( [ ROOT_KEY, 'post-1' ] );
		$is_valid = $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] );

		// Assert.
		$this->assertTrue( $is_valid );
		$this->assertSame( 1, $option_reads );
	}

	public function test_validate__skips_option_update_when_tree_is_unchanged() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

		$this->track_option_writes( ROOT_KEY );

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

		// Assert.
		$this->assertSame( 0, $this->option_writes[ ROOT_KEY ] );
	}

	public function test_is_valid__reflects_option_deleted_outside_cache_validity() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ] );

		// Act.
		delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );

		// Assert.
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ) );
	}

	public function test_defer__writes_each_changed_root_once() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$this->track_option_writes( ROOT_KEY );
		$this->track_option_writes( self::SECOND_ROOT_KEY );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

			$other_instance = new Cache_Validity();
			$other_instance->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
			$other_instance->validate( [ self::SECOND_ROOT_KEY, 'rel-1' ], [ 10 ] );

			$this->assertTrue( $other_instance->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
			$this->assertSame( 0, $this->option_writes[ ROOT_KEY ] );
			$this->assertSame( 0, $this->option_writes[ self::SECOND_ROOT_KEY ] );
		} );

		// Assert.
		$this->assertSame( 1, $this->option_writes[ ROOT_KEY ] );
		$this->assertSame( 1, $this->option_writes[ self::SECOND_ROOT_KEY ] );

		wp_cache_flush();
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
		$this->assertSame( 'v2', $cache_validity->get_meta( [ ROOT_KEY, 'post-2' ] ) );
		$this->assertSame( [ 10 ], $cache_validity->get_meta( [ self::SECOND_ROOT_KEY, 'rel-1' ] ) );
	}

	public function test_defer__skips_write_when_tree_is_unchanged() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
		$this->track_option_writes( ROOT_KEY );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
		} );

		// Assert.
		$this->assertSame( 0, $this->option_writes[ ROOT_KEY ] );
	}

	public function test_validate__writes_immediately_outside_defer() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] );
		$this->track_option_writes( ROOT_KEY );

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

		// Assert.
		$this->assertSame( 2, $this->option_writes[ ROOT_KEY ] );

		$stored = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );
		$this->assertArrayHasKey( 'post-1', $stored['children'] );
		$this->assertArrayHasKey( 'post-2', $stored['children'] );
	}

	public function test_defer__nested_defer_writes_once_when_outermost_ends() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$this->track_option_writes( ROOT_KEY );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

			$cache_validity->defer_writes( function () use ( $cache_validity ) {
				$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
			} );

			$this->assertSame( 0, $this->option_writes[ ROOT_KEY ] );
		} );

		// Assert.
		$this->assertSame( 1, $this->option_writes[ ROOT_KEY ] );
	}

	public function test_defer__writes_pending_validations_when_callback_throws() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$caught = null;

		// Act.
		try {
			$cache_validity->defer_writes( function () use ( $cache_validity ) {
				$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

				throw new \RuntimeException( 'render failed' );
			} );
		} catch ( \RuntimeException $e ) {
			$caught = $e;
		}

		// Assert.
		$this->assertSame( 'render failed', $caught->getMessage() );
		$this->assertSame( 'v1', $this->get_stored_tree()['children']['post-1']['meta'] );

		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
		$this->assertSame( 'v2', $this->get_stored_tree()['children']['post-2']['meta'] );
	}

	public function test_validate__does_not_overwrite_concurrent_change() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		$concurrent_tree = [
			'state' => false,
			'children' => [
				'post-3' => [
					'state' => true,
					'meta' => 'v3',
				],
			],
		];

		$this->replace_stored_tree_concurrently( $concurrent_tree );

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

		// Assert.
		$this->assertSame( $concurrent_tree, $this->get_stored_tree() );
	}

	public function test_defer__drops_validations_when_option_changed_concurrently() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		$concurrent_tree = [
			'state' => false,
			'children' => [
				'post-3' => [
					'state' => true,
					'meta' => 'v3',
				],
			],
		];

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity, $concurrent_tree ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			$this->replace_stored_tree_concurrently( $concurrent_tree );
		} );

		// Assert.
		$this->assertSame( $concurrent_tree, $this->get_stored_tree() );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ) );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-3' ] ) );
	}

	public function test_defer__does_not_recreate_option_deleted_concurrently() {
		// Arrange.
		global $wpdb;

		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity, $wpdb ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			$wpdb->delete( $wpdb->options, [ 'option_name' => Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY ] );
		} );

		// Assert.
		$this->assertNull( $this->get_stored_tree() );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ) );
	}

	public function test_defer__does_not_overwrite_option_created_concurrently() {
		// Arrange.
		global $wpdb;

		$cache_validity = new Cache_Validity();

		$concurrent_tree = [
			'state' => false,
			'children' => [
				'post-1' => [
					'state' => true,
					'meta' => 'theirs',
				],
			],
		];

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity, $wpdb, $concurrent_tree ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'mine' );

			$wpdb->insert( $wpdb->options, [
				'option_name' => Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY,
				'option_value' => maybe_serialize( $concurrent_tree ),
				'autoload' => 'off',
			] );
		} );

		// Assert.
		$this->assertSame( $concurrent_tree, $this->get_stored_tree() );
	}

	public function test_invalidate__applies_on_top_of_concurrent_change() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

		$this->replace_stored_tree_concurrently( [
			'state' => false,
			'children' => [
				'post-1' => [
					'state' => true,
					'meta' => 'v1',
				],
				'post-2' => [
					'state' => true,
					'meta' => 'v2',
				],
				'post-3' => [
					'state' => true,
					'meta' => 'v3',
				],
			],
		] );

		// Act.
		$cache_validity->invalidate( [ ROOT_KEY, 'post-1' ] );

		// Assert.
		$stored = $this->get_stored_tree();
		$this->assertArrayNotHasKey( 'post-1', $stored['children'] );
		$this->assertSame( 'v2', $stored['children']['post-2']['meta'] );
		$this->assertSame( 'v3', $stored['children']['post-3']['meta'] );
	}

	public function test_invalidate__during_defer_is_written_immediately() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity ) {
			$cache_validity->invalidate( [ ROOT_KEY, 'post-1' ] );

			// Assert.
			$this->assertArrayNotHasKey( 'post-1', $this->get_stored_tree()['children'] );
		} );

		// Assert.
		$this->assertSame( 'v2', $this->get_stored_tree()['children']['post-2']['meta'] );
	}

	public function test_defer__drops_validations_when_option_deleted_in_same_request() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-0' ], 'v0' );
		$this->track_option_writes( ROOT_KEY );

		// Act.
		$cache_validity->defer_writes( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

			delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );
		} );

		// Assert.
		$this->assertSame( 0, $this->option_writes[ ROOT_KEY ] );
		$this->assertNull( $this->get_stored_tree() );
	}
}
