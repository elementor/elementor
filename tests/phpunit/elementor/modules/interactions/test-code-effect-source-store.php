<?php

use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Source_Store extends Elementor_Test_Base {
	const CODE = '({ element }) => { element.dataset.ran = "1\\n"; }';

	private function count_records(): int {
		return count( get_posts( [
			'post_type' => Code_Effect_Source_Store::POST_TYPE,
			'post_status' => 'any',
			'posts_per_page' => -1,
			'fields' => 'ids',
		] ) );
	}

	public function test_put__stores_the_same_code_once() {
		// Arrange.
		$before = $this->count_records();

		// Act.
		$first = Code_Effect_Source_Store::put( self::CODE );
		$second = Code_Effect_Source_Store::put( self::CODE );

		// Assert.
		$this->assertSame( $first, $second );
		$this->assertSame( hash( 'sha256', self::CODE ), $first );
		$this->assertSame( $before + 1, $this->count_records() );
	}

	public function test_get__returns_the_exact_code_with_backslashes() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );

		// Act.
		$code = Code_Effect_Source_Store::get( $hash );

		// Assert.
		$this->assertSame( self::CODE, $code );
	}

	public function test_get__returns_null_for_an_unknown_or_malformed_hash() {
		// Act & Assert.
		$this->assertNull( Code_Effect_Source_Store::get( hash( 'sha256', 'never stored' ) ) );
		$this->assertNull( Code_Effect_Source_Store::get( 'not-a-hash' ) );
	}

	public function test_get__returns_null_when_the_stored_code_does_not_match_its_hash() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		$post_id = get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'name' => $hash, 'fields' => 'ids', 'post_status' => 'any' ] )[0];
		update_post_meta( $post_id, Code_Effect_Source_Store::CODE_META_KEY, wp_slash( 'tampered' ) );

		// Act & Assert.
		$this->assertNull( Code_Effect_Source_Store::get( $hash ) );
	}

	public function test_put__repairs_a_record_whose_stored_code_does_not_match() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		$post_id = get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'name' => $hash, 'fields' => 'ids', 'post_status' => 'any' ] )[0];
		delete_post_meta( $post_id, Code_Effect_Source_Store::CODE_META_KEY );
		$before = $this->count_records();

		// Act.
		$result = Code_Effect_Source_Store::put( self::CODE );

		// Assert.
		$this->assertSame( $hash, $result );
		$this->assertSame( self::CODE, Code_Effect_Source_Store::get( $hash ) );
		$this->assertSame( $before, $this->count_records() );
	}

	public function test_put__returns_null_when_the_code_cannot_be_stored() {
		// Arrange.
		$code = '() => "unstorable"';
		add_filter( 'update_post_metadata', fn ( $check, $id, $key ) => Code_Effect_Source_Store::CODE_META_KEY === $key ? false : $check, 10, 3 );

		// Act.
		$result = Code_Effect_Source_Store::put( $code );

		// Assert.
		$this->assertNull( $result );
	}

	public function test_put__keeps_records_apart_after_switching_sites() {
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Requires multisite.' );
		}

		// Arrange.
		$other_code = '() => "other site"';
		$hash = Code_Effect_Source_Store::put( self::CODE );
		$record_id = get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'name' => $hash, 'fields' => 'ids', 'post_status' => 'any' ] )[0];

		remove_all_actions( 'wpmu_new_blog' );
		switch_to_blog( self::factory()->blog->create() );
		wp_insert_post( [
			'import_id' => $record_id,
			'post_type' => Code_Effect_Source_Store::POST_TYPE,
			'post_status' => 'publish',
			'post_name' => Code_Effect_Source_Store::hash_for( $other_code ),
			'post_title' => 'other',
		] );
		update_post_meta( $record_id, Code_Effect_Source_Store::CODE_META_KEY, wp_slash( $other_code ) );

		// Act.
		$has_before_put = Code_Effect_Source_Store::has( $hash );
		Code_Effect_Source_Store::put( self::CODE );
		$stored_code = Code_Effect_Source_Store::get( $hash );
		$other_record_code = get_post_meta( $record_id, Code_Effect_Source_Store::CODE_META_KEY, true );
		restore_current_blog();

		// Assert.
		$this->assertFalse( $has_before_put );
		$this->assertSame( self::CODE, $stored_code );
		$this->assertSame( $other_code, $other_record_code );
	}

	public function test_register_post_type__includes_the_records_in_wordpress_exports() {
		// Act.
		$exportable = get_post_types( [ 'can_export' => true ] );

		// Assert.
		$this->assertContains( Code_Effect_Source_Store::POST_TYPE, $exportable );
	}

	public function test_put__rejects_empty_and_too_long_code() {
		// Act & Assert.
		$this->assertNull( Code_Effect_Source_Store::put( '' ) );
		$this->assertNull( Code_Effect_Source_Store::put( str_repeat( 'a', Code_Prop_Type::MAX_LENGTH + 1 ) ) );
	}

	public function test_has__reflects_whether_the_code_is_stored() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );

		// Act & Assert.
		$this->assertTrue( Code_Effect_Source_Store::has( $hash ) );
		$this->assertFalse( Code_Effect_Source_Store::has( hash( 'sha256', 'never stored' ) ) );
	}
}
