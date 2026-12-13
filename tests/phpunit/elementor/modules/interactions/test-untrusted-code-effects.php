<?php

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Untrusted_Code_Effects;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Untrusted_Code_Effects extends Elementor_Test_Base {

	private function item( string $effect ): array {
		return [ 'value' => [ 'animation' => [ 'value' => [ 'effect' => [ 'value' => $effect ] ] ] ] ];
	}

	private function post_last_edited_by( string $role ): int {
		$post_id = self::factory()->post->create();
		$editor_id = self::factory()->user->create( [ 'role' => $role ] );

		if ( 'administrator' === $role && is_multisite() ) {
			grant_super_admin( $editor_id );
		}

		update_post_meta( $post_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $editor_id );

		return $post_id;
	}

	public function test_remove__keeps_code_effects_on_a_post_last_edited_by_a_trusted_user() {
		// Arrange.
		$post_id = $this->post_last_edited_by( 'administrator' );
		$items = [ $this->item( 'code' ), $this->item( 'fade' ) ];

		// Act.
		$result = Untrusted_Code_Effects::remove( $items, $post_id );

		// Assert.
		$this->assertSame( $items, $result );
	}

	public function test_remove__drops_code_effects_on_a_post_last_edited_by_an_untrusted_user() {
		// Arrange.
		$post_id = $this->post_last_edited_by( 'author' );
		$items = [ $this->item( 'code' ), $this->item( 'fade' ) ];

		// Act.
		$result = Untrusted_Code_Effects::remove( $items, $post_id );

		// Assert.
		$this->assertSame( [ $this->item( 'fade' ) ], $result );
	}
}
