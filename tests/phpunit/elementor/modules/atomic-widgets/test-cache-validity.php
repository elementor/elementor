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

		$option_updates = 0;
		add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, function ( $value ) use ( &$option_updates ) {
			++$option_updates;

			return $value;
		} );

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

		// Assert.
		$this->assertSame( 0, $option_updates );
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

	public function test_batch__performs_single_option_write_per_dirty_root() {
		// Arrange.
		$second_root = ROOT_KEY . '_second';
		$cache_validity = new Cache_Validity();

		$writes = [
			ROOT_KEY => 0,
			$second_root => 0,
		];

		add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, function ( $value ) use ( &$writes ) {
			++$writes[ ROOT_KEY ];

			return $value;
		} );

		add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . $second_root, function ( $value ) use ( &$writes, $second_root ) {
			++$writes[ $second_root ];

			return $value;
		} );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $second_root, &$writes ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'mobile' ], [ 'should_exist' => false ] );

			// Separate Cache_Validity instance shares the active batch.
			$other_instance = new Cache_Validity();
			$other_instance->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
			$other_instance->validate( [ $second_root, 'rel-1' ], [ 10, 20 ] );
			$other_instance->validate( [ $second_root, 'rel-2' ], [ 30 ] );

			// In-memory reads immediately reflect pending mutations while DB is still untouched.
			$this->assertTrue( $other_instance->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
			$this->assertSame( 'v1', $other_instance->get_meta( [ ROOT_KEY, 'post-1' ] ) );
			$this->assertSame( 0, $writes[ ROOT_KEY ] );
			$this->assertSame( 0, $writes[ $second_root ] );
		} );

		// Assert.
		$this->assertSame( 1, $writes[ ROOT_KEY ] );
		$this->assertSame( 1, $writes[ $second_root ] );

		wp_cache_flush();
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
		$this->assertSame( [ 'should_exist' => false ], $cache_validity->get_meta( [ ROOT_KEY, 'post-1', 'mobile' ] ) );
		$this->assertSame( 'v2', $cache_validity->get_meta( [ ROOT_KEY, 'post-2' ] ) );
		$this->assertSame( [ 10, 20 ], $cache_validity->get_meta( [ $second_root, 'rel-1' ] ) );
		$this->assertSame( [ 30 ], $cache_validity->get_meta( [ $second_root, 'rel-2' ] ) );

		delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . $second_root );
	}

	public function test_batch__skips_option_write_when_batch_produces_no_changes() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

		$writes = 0;
		add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
		} );

		// Assert.
		$this->assertSame( 0, $writes );
	}

	public function test_validate__writes_immediately_outside_batch() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$writes = 0;

		add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		// Act.
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

		// Assert.
		$this->assertSame( 2, $writes );
		$stored = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );
		$this->assertArrayHasKey( 'post-1', $stored['children'] );
		$this->assertArrayHasKey( 'post-2', $stored['children'] );
	}

	public function test_invalidate__writes_immediately_during_batch_and_clears_pending_subtree() {
		// Arrange.
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-3' ], 'v3' );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			$cache_validity->invalidate( [ ROOT_KEY, 'post-3' ] );
			$cache_validity->invalidate( [ ROOT_KEY, 'post-1' ] );

			// DB immediately reflects post-3 invalidation without prematurely flushing post-2.
			$stored_mid_batch = get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY );
			$this->assertArrayNotHasKey( 'post-3', $stored_mid_batch['children'] ?? [] );
			$this->assertArrayNotHasKey( 'post-2', $stored_mid_batch['children'] ?? [] );
			$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
			$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ) );
		} );

		// Assert.
		wp_cache_flush();
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ) );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-3' ] ) );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ) );
		$this->assertSame( 'v2', $cache_validity->get_meta( [ ROOT_KEY, 'post-2' ] ) );
	}

	public function test_batch__merges_concurrent_sibling_changes_from_db() {
		// Arrange.
		global $wpdb;

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $wpdb, $option ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			// Simulate a concurrent request modifying wp_options directly (invalidating post-1 and adding post-3)
			// while this process's WP options cache still holds the pre-batch snapshot.
			$concurrent_tree = [
				'state' => false,
				'children' => [
					'post-3' => [
						'state' => true,
						'meta' => 'v3',
					],
				],
			];

			$wpdb->update(
				$wpdb->options,
				[ 'option_value' => maybe_serialize( $concurrent_tree ) ],
				[ 'option_name' => $option ]
			);
		} );

		// Assert.
		wp_cache_flush();
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ), 'Concurrent sibling invalidation must be preserved.' );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-3' ] ), 'Concurrent sibling validation must be preserved.' );
		$this->assertSame( 'v3', $cache_validity->get_meta( [ ROOT_KEY, 'post-3' ] ) );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ), 'This request pending validation must be applied.' );
		$this->assertSame( 'v2', $cache_validity->get_meta( [ ROOT_KEY, 'post-2' ] ) );
	}

	public function test_batch__does_not_overwrite_concurrent_root_invalidation() {
		// Arrange.
		global $wpdb;

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		$writes = 0;
		add_filter( 'pre_update_option_' . $option, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $wpdb, $option ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			// Simulate a concurrent clear_cache deleting the root option directly in DB.
			$wpdb->delete( $wpdb->options, [ 'option_name' => $option ] );
		} );

		// Assert.
		$this->assertSame( 0, $writes );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ) );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ) );
		wp_cache_flush();
		$this->assertFalse( get_option( $option ) );
	}

	public function test_batch__does_not_overwrite_concurrent_ancestor_invalidation() {
		// Arrange.
		global $wpdb;

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $wpdb, $option ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );
			$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );

			// Simulate a concurrent save invalidating post-1 directly in DB.
			$concurrent_tree = [
				'state' => false,
				'children' => [],
			];

			$wpdb->update(
				$wpdb->options,
				[ 'option_value' => maybe_serialize( $concurrent_tree ) ],
				[ 'option_name' => $option ]
			);
		} );

		// Assert.
		wp_cache_flush();
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ), 'Concurrent ancestor invalidation must not be overwritten.' );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ), 'Child under concurrently invalidated ancestor must not be resurrected.' );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-2' ] ), 'Unaffected sibling path should still persist.' );
	}

	public function test_batch__does_not_overwrite_concurrent_revalidation_of_same_path() {
		// Arrange.
		global $wpdb;

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $wpdb, $option ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v-request-a' );
			$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

			// Simulate a concurrent request winning the race for post-1 with a newer version.
			$concurrent_tree = [
				'state' => false,
				'children' => [
					'post-1' => [
						'state' => true,
						'meta' => 'v-request-b',
						'children' => [
							'desktop' => [
								'state' => true,
								'meta' => [ 'should_exist' => true ],
							],
						],
					],
				],
			];

			$wpdb->insert(
				$wpdb->options,
				[
					'option_name' => $option,
					'option_value' => maybe_serialize( $concurrent_tree ),
					'autoload' => 'no',
				]
			);
		} );

		// Assert.
		wp_cache_flush();
		$this->assertSame( 'v-request-b', $cache_validity->get_meta( [ ROOT_KEY, 'post-1' ] ) );
	}

	public function test_batch__flushes_dirty_roots_on_shutdown() {
		// Arrange.
		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();

		$writes = 0;
		add_filter( 'pre_update_option_' . $option, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		$cache_validity->begin_batch();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
		$cache_validity->validate( [ ROOT_KEY, 'post-1', 'desktop' ], [ 'should_exist' => true ] );

		$this->assertSame( 0, $writes );

		// Act.
		$had_ob_flush = has_action( 'shutdown', 'wp_ob_end_flush_all' );
		if ( false !== $had_ob_flush ) {
			remove_action( 'shutdown', 'wp_ob_end_flush_all', $had_ob_flush );
		}

		try {
			do_action( 'shutdown' );
		} finally {
			if ( false !== $had_ob_flush ) {
				add_action( 'shutdown', 'wp_ob_end_flush_all', $had_ob_flush );
			}
		}

		// Assert.
		$this->assertSame( 1, $writes );
		wp_cache_flush();
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, 'post-1', 'desktop' ] ) );
		$this->assertSame( 'v1', $cache_validity->get_meta( [ ROOT_KEY, 'post-1' ] ) );

		// Writes after shutdown are immediate again.
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
		$this->assertSame( 2, $writes );
	}

	public function test_batch__supports_nested_batches_and_flushes_on_outer_end() {
		// Arrange.
		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();

		$writes = 0;
		add_filter( 'pre_update_option_' . $option, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		// Act & Assert.
		$cache_validity->begin_batch();
		$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );

		$cache_validity->begin_batch();
		$cache_validity->validate( [ ROOT_KEY, 'post-2' ], 'v2' );
		$cache_validity->end_batch();

		$this->assertSame( 0, $writes, 'Inner end_batch must not flush while outer batch is active.' );

		$cache_validity->end_batch();

		$this->assertSame( 1, $writes, 'Outer end_batch must flush once.' );
	}

	public function test_batch__merges_concurrent_sibling_sharing_placeholder_parent() {
		// Arrange.
		global $wpdb;

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $wpdb, $option ) {
			$cache_validity->validate( [ ROOT_KEY, '42', 'frontend' ], 'v-frontend' );
			$cache_validity->validate( [ ROOT_KEY, '42', 'frontend', 'desktop' ], [ 'should_exist' => true ] );

			// Concurrent preview render creates placeholder node '42' with sibling 'preview'.
			$concurrent_tree = [
				'state' => false,
				'children' => [
					'42' => [
						'state' => false,
						'children' => [
							'preview' => [
								'state' => true,
								'meta' => 'v-preview',
							],
						],
					],
				],
			];

			$wpdb->insert(
				$wpdb->options,
				[
					'option_name' => $option,
					'option_value' => maybe_serialize( $concurrent_tree ),
					'autoload' => 'no',
				]
			);
		} );

		// Assert.
		wp_cache_flush();
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, '42', 'preview' ] ) );
		$this->assertSame( 'v-preview', $cache_validity->get_meta( [ ROOT_KEY, '42', 'preview' ] ) );
		$this->assertTrue( $cache_validity->is_valid( [ ROOT_KEY, '42', 'frontend', 'desktop' ] ) );
		$this->assertSame( 'v-frontend', $cache_validity->get_meta( [ ROOT_KEY, '42', 'frontend' ] ) );
	}

	public function test_batch__external_delete_option_during_batch_is_not_overwritten() {
		// Arrange.
		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . ROOT_KEY;
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ ROOT_KEY, 'post-0' ], 'v0' );

		$writes = 0;
		add_filter( 'pre_update_option_' . $option, function ( $value ) use ( &$writes ) {
			++$writes;

			return $value;
		} );

		// Act.
		$cache_validity->batch( function () use ( $cache_validity, $option ) {
			$cache_validity->validate( [ ROOT_KEY, 'post-1' ], 'v1' );
			delete_option( $option );
		} );

		// Assert.
		$this->assertSame( 0, $writes );
		$this->assertFalse( get_option( $option ) );
		$this->assertFalse( $cache_validity->is_valid( [ ROOT_KEY, 'post-1' ] ) );
	}
}
