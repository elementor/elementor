<?php

namespace Elementor\Testing\Modules\Interactions;

use Elementor\Modules\Interactions\Validated_Save;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Validated_Save extends TestCase {
	public function test_is_active__false_by_default() {
		// Assert.
		$this->assertFalse( Validated_Save::is_active() );
	}

	public function test_run__active_inside_callback_and_inactive_after() {
		// Act.
		$active_inside = Validated_Save::run( fn() => Validated_Save::is_active() );

		// Assert.
		$this->assertTrue( $active_inside );
		$this->assertFalse( Validated_Save::is_active() );
	}

	public function test_run__resets_on_exception() {
		// Act.
		try {
			Validated_Save::run( function () {
				throw new \RuntimeException( 'boom' );
			} );
		} catch ( \RuntimeException $e ) {
			// Expected.
		}

		// Assert.
		$this->assertFalse( Validated_Save::is_active() );
	}

	public function test_run_if_marked__runs_active_only_when_marked() {
		// Arrange.
		$document_id = 42;
		Validated_Save::mark( $document_id );

		// Act.
		$active_first = Validated_Save::run_if_marked( $document_id, fn() => Validated_Save::is_active() );
		$active_second = Validated_Save::run_if_marked( $document_id, fn() => Validated_Save::is_active() );

		// Assert.
		$this->assertTrue( $active_first );
		$this->assertFalse( $active_second );
		$this->assertFalse( Validated_Save::is_active() );
	}
}
