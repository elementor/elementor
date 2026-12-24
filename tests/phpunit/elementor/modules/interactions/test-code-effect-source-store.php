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
