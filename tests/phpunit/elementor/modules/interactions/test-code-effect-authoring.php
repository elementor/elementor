<?php

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Authoring extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();
		$this->grant_unfiltered_html_in_multisite();
	}

	public function test_is_active__returns_false_outside_of_run() {
		// Act & Assert.
		$this->assertFalse( Code_Effect_Authoring::is_active() );
	}

	public function test_run__is_active_inside_the_callback_and_returns_its_result() {
		// Act.
		$result = Code_Effect_Authoring::run( fn() => Code_Effect_Authoring::is_active() );

		// Assert.
		$this->assertTrue( $result );
		$this->assertFalse( Code_Effect_Authoring::is_active() );
	}

	public function test_run__stays_active_in_a_nested_run_until_the_outer_one_ends() {
		// Act.
		$active_after_nested = Code_Effect_Authoring::run( function () {
			Code_Effect_Authoring::run( fn() => null );

			return Code_Effect_Authoring::is_active();
		} );

		// Assert.
		$this->assertTrue( $active_after_nested );
	}

	public function test_run__deactivates_when_the_callback_throws() {
		// Act.
		try {
			Code_Effect_Authoring::run( function () {
				throw new \RuntimeException( 'failed' );
			} );
		} catch ( \RuntimeException $e ) {
			$thrown = true;
		}

		// Assert.
		$this->assertTrue( $thrown );
		$this->assertFalse( Code_Effect_Authoring::is_active() );
	}

	public function test_is_active__returns_false_inside_run_for_a_user_without_unfiltered_html() {
		// Arrange.
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'author' ] ) );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => Code_Effect_Authoring::is_active() );

		// Assert.
		$this->assertFalse( $result );
	}

	private function grant_unfiltered_html_in_multisite(): void {
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
	}
}
